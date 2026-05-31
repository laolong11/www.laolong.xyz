import { v4 as uuidv4 } from "uuid";
import pool from "../db/pool.js";
import { broadcastNotificationCreated, createNotification } from "./notification.js";

const PUNISHMENT_TYPES = new Set(["post", "chat"]);

export function isValidPunishmentType(type) {
    return PUNISHMENT_TYPES.has(String(type || "").trim());
}

export function toReadablePunishmentType(type) {
    return String(type || "").trim() === "chat" ? "聊天" : "发帖";
}

export function calculateEndsAt(input = {}) {
    const now = new Date();
    const preset = String(input.preset || "").trim();
    const customValue = Number(input.customValue || 0);
    const customUnit = String(input.customUnit || "").trim();

    if (preset === "permanent") {
        return null;
    }

    const mapping = {
        "1d": { value: 1, unit: "day" },
        "5d": { value: 5, unit: "day" },
        "10d": { value: 10, unit: "day" },
        "1m": { value: 1, unit: "month" }
    };

    let duration = mapping[preset] || null;
    if (preset === "custom") {
        if (!Number.isFinite(customValue) || customValue <= 0) {
            return undefined;
        }
        if (!["hour", "day", "year"].includes(customUnit)) {
            return undefined;
        }
        duration = {
            value: Math.floor(customValue),
            unit: customUnit
        };
    }

    if (!duration) {
        return undefined;
    }

    const endsAt = new Date(now);
    if (duration.unit === "hour") {
        endsAt.setHours(endsAt.getHours() + duration.value);
    }
    if (duration.unit === "day") {
        endsAt.setDate(endsAt.getDate() + duration.value);
    }
    if (duration.unit === "month") {
        endsAt.setMonth(endsAt.getMonth() + duration.value);
    }
    if (duration.unit === "year") {
        endsAt.setFullYear(endsAt.getFullYear() + duration.value);
    }
    return endsAt;
}

export async function getActivePunishmentByType(userId, type) {
    const [rows] = await pool.query(
        `
        SELECT id, user_id, type, reason, status, starts_at, ends_at, appeal_status
          FROM user_punishments
         WHERE user_id = ?
           AND type = ?
           AND status = 'active'
         ORDER BY created_at DESC
         LIMIT 1
        `,
        [userId, type]
    );
    return rows[0] || null;
}

export async function enforcePunishment(req, res, userId, type) {
    const punishment = await getActivePunishmentByType(userId, type);
    if (!punishment) {
        return false;
    }
    const message = type === "chat" ? "您已被禁止聊天" : "您已被禁止发帖";
    res.status(403).json({
        message,
        code: `${type}_forbidden`,
        data: {
            punishmentId: punishment.id,
            endsAt: punishment.ends_at,
            reason: punishment.reason
        }
    });
    return true;
}

export async function createPunishmentNotification(req, {
    recipientId,
    type,
    reason,
    endsAt
}) {
    const actionText = toReadablePunishmentType(type);
    const timeText = endsAt ? ` 结束时间：${new Date(endsAt).toLocaleString("zh-CN", { hour12: false })}` : " 时长：永久";
    const notificationId = await createNotification({
        recipientId,
        actorId: null,
        type: "punishment_created",
        category: "system",
        title: `处罚通知：${actionText}`,
        content: `你已被限制${actionText}权限 原因：${reason}${timeText}`,
        targetType: "punishment",
        targetId: recipientId
    });
    broadcastNotificationCreated(req, notificationId, recipientId);
}

export async function closeExpiredPunishmentsAndNotify(broadcastReqLike = null) {
    const now = new Date();
    const [expiredRows] = await pool.query(
        `
        SELECT id, user_id, type
          FROM user_punishments
         WHERE status = 'active'
           AND ends_at IS NOT NULL
           AND ends_at <= ?
        `,
        [now]
    );

    if (!expiredRows.length) {
        return { ended: 0, notified: 0 };
    }

    const ids = expiredRows.map((row) => row.id);
    const placeholders = ids.map(() => "?").join(",");
    await pool.query(
        `
        UPDATE user_punishments
           SET status = 'ended', ended_at = ?, updated_at = ?
         WHERE id IN (${placeholders})
        `,
        [now, now, ...ids]
    );

    let notified = 0;
    for (const row of expiredRows) {
        const exists = await createNotification({
            recipientId: row.user_id,
            actorId: null,
            type: "punishment_ended",
            category: "system",
            title: `处罚结束：${toReadablePunishmentType(row.type)}`,
            content: `你的${toReadablePunishmentType(row.type)}处罚已结束`,
            targetType: "punishment",
            targetId: row.user_id
        });
        if (exists) {
            notified += 1;
            const broadcast = broadcastReqLike?.app?.get?.("broadcast") || broadcastReqLike?.get?.("broadcast");
            if (typeof broadcast === "function") {
                broadcast({
                    type: "notification-created",
                    payload: {
                        id: exists,
                        recipientId: row.user_id
                    }
                });
            }
        }
    }

    return {
        ended: expiredRows.length,
        notified
    };
}

export function buildRemainingText(endsAt) {
    if (!endsAt) {
        return "永久";
    }
    const diffMs = new Date(endsAt).getTime() - Date.now();
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
        return "已结束";
    }
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days > 0) {
        return `${days}天${hours}小时`;
    }
    return `${Math.max(1, hours)}小时`;
}

export function createPunishmentId() {
    return uuidv4();
}
