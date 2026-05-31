import { v4 as uuidv4 } from "uuid";
import pool from "../db/pool.js";
import { buildUserPrefix } from "./prefix.js";
import { enqueueNotificationCountersRefresh } from "./notificationQueue.js";
import { invalidateNotificationCountersCache } from "./notificationCounters.js";

function parseExtra(extraJson) {
    if (!extraJson) {
        return null;
    }
    if (typeof extraJson === "object") {
        return extraJson;
    }
    try {
        return JSON.parse(extraJson);
    } catch (error) {
        return null;
    }
}

function buildJumpPath(type, targetType, targetId, extra) {
    if (type === "register_success") {
        return null;
    }
    if (targetType === "profile") {
        return "/profile";
    }
    if (targetType === "user" && targetId) {
        return `/user?id=${targetId}`;
    }
    if (targetType === "thread" && targetId) {
        const params = new URLSearchParams();
        params.set("id", targetId);
        if (type === "thread_review_approved") {
            params.set("from", "/profile?section=posts&postTab=published");
        }
        if (extra?.commentId) {
            params.set("commentId", String(extra.commentId));
        }
        if (extra?.replyId) {
            params.set("replyId", String(extra.replyId));
        }
        return `/post?${params.toString()}`;
    }
    if (targetType === "console") {
        if (typeof extra?.consolePath === "string" && String(extra.consolePath).trim()) {
            return String(extra.consolePath).trim();
        }
        if (extra?.section === "appeals") {
            const params = new URLSearchParams();
            if (targetId) {
                params.set("appealId", String(targetId));
            }
            params.set("openReview", "1");
            return `/console/appeals?${params.toString()}`;
        }
        return "/console/users";
    }
    if (targetType === "punishment") {
        const params = new URLSearchParams();
        params.set("section", "punishments");
        if (type === "appeal_submitted") {
            params.set("punishmentTab", "appealing");
        } else if (type === "appeal_approved" || type === "punishment_ended") {
            params.set("punishmentTab", "ended");
        } else {
            params.set("punishmentTab", "active");
        }
        if (targetId) {
            params.set("punishmentId", String(targetId));
        }
        return `/profile?${params.toString()}`;
    }
    if (targetType === "appeal" && targetId) {
        return `/profile?section=punishments&punishmentTab=appealing&punishmentId=${encodeURIComponent(String(targetId))}`;
    }
    return null;
}

export async function createNotification({
    recipientId,
    actorId = null,
    type,
    category = "system",
    title,
    content,
    targetType = null,
    targetId = null,
    extra = null
}) {
    if (!recipientId || !type || !title || !content) {
        return null;
    }
    if (actorId && String(actorId) === String(recipientId) && category !== "system") {
        return null;
    }
    const now = new Date();
    const id = uuidv4();
    const extraJson = extra ? JSON.stringify(extra) : null;
    await pool.query(
        "INSERT INTO notifications (id, recipient_id, actor_id, type, category, title, content, target_type, target_id, extra_json, is_read, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL)",
        [id, recipientId, actorId, type, category, title, content, targetType, targetId, extraJson, now]
    );
    enqueueNotificationCountersRefresh(recipientId);
    return id;
}

export async function createBulkNotifications({
    recipientIds,
    actorId = null,
    type,
    category = "system",
    title,
    content,
    targetType = null,
    targetId = null,
    extra = null
}) {
    const normalizedRecipientIds = Array.from(
        new Set(
            (Array.isArray(recipientIds) ? recipientIds : [])
                .map((item) => String(item || "").trim())
                .filter(Boolean)
        )
    );
    if (!normalizedRecipientIds.length || !type || !title || !content) {
        return [];
    }

    const extraJson = extra ? JSON.stringify(extra) : null;
    const now = new Date();
    const notifications = normalizedRecipientIds
        .filter((recipientId) => !(actorId && String(actorId) === recipientId && category !== "system"))
        .map((recipientId) => ({
            id: uuidv4(),
            recipientId
        }));

    if (!notifications.length) {
        return [];
    }

    const placeholders = notifications.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL)").join(", ");
    const params = notifications.flatMap((item) => ([
        item.id,
        item.recipientId,
        actorId,
        type,
        category,
        title,
        content,
        targetType,
        targetId,
        extraJson,
        now
    ]));

    await pool.query(
        `INSERT INTO notifications (id, recipient_id, actor_id, type, category, title, content, target_type, target_id, extra_json, is_read, created_at, read_at) VALUES ${placeholders}`,
        params
    );

    notifications.forEach((item) => {
        invalidateNotificationCountersCache(item.recipientId);
    });

    return notifications;
}

export function broadcastNotificationCreated(req, notificationId, recipientId) {
    if (!req || !notificationId || !recipientId) {
        return;
    }
    const broadcast = req.app?.get?.("broadcast");
    if (typeof broadcast !== "function") {
        return;
    }
    broadcast({
        type: "notification-created",
        payload: {
            id: notificationId,
            recipientId
        }
    });
}

export function mapNotificationRow(row) {
    const extra = parseExtra(row.extra_json);
    return {
        id: row.id,
        recipientId: row.recipient_id,
        actorId: row.actor_id,
        type: row.type,
        category: row.category,
        title: row.title,
        content: row.content,
        isRead: Boolean(row.is_read),
        createdAt: row.created_at,
        readAt: row.read_at,
        targetType: row.target_type,
        targetId: row.target_id,
        extra,
        jumpPath: buildJumpPath(row.type, row.target_type, row.target_id, extra),
        actor: row.actor_id && row.category !== "system"
            ? {
                id: row.actor_id,
                nickname: row.actor_name || "用户",
                avatarUrl: row.actor_avatar || "img/head/default_head.png",
                prefix: buildUserPrefix({
                    role: row.actor_role,
                    rolePrefixLabel: row.actor_role_prefix_label,
                    rolePrefixBgColor: row.actor_role_prefix_bg,
                    rolePrefixTextColor: row.actor_role_prefix_text,
                    boardName: row.actor_role === "sub_moderator" ? row.actor_board_name : row.actor_module_title
                })
            }
            : null
    };
}
