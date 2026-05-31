import { Router } from "express";
import pool from "../../db/pool.js";
import { authRequired, adminRequired } from "../../middlewares/auth.js";
import {
    buildRemainingText,
    calculateEndsAt,
    createPunishmentId,
    createPunishmentNotification,
    getActivePunishmentByType,
    isValidPunishmentType,
    toReadablePunishmentType
} from "../../utils/punishment.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";

const router = Router();

function toSafeInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

function parseAppealEvidence(value) {
    if (!value) {
        return [];
    }
    if (Array.isArray(value)) {
        return value.map((item) => String(item || "").trim()).filter(Boolean);
    }
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed)
                ? parsed.map((item) => String(item || "").trim()).filter(Boolean)
                : [];
        } catch (error) {
            return [];
        }
    }
    return [];
}

function mapPunishmentRow(row) {
    const evidence = parseAppealEvidence(row.appeal_evidence_json);
    return {
        id: row.id,
        userId: row.user_id,
        type: row.type,
        typeLabel: toReadablePunishmentType(row.type),
        reason: row.reason,
        status: row.status,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        endedAt: row.ended_at,
        remainingText: row.status === "active" ? buildRemainingText(row.ends_at) : "已结束",
        appealStatus: row.appeal_status || "none",
        appealReason: row.appeal_reason || "",
        appealReviewReason: row.appeal_review_reason || "",
        appealEvidence: evidence,
        appealCreatedAt: row.appeal_created_at,
        canAppeal: row.status === "active" && (row.appeal_status || "none") === "none"
    };
}

router.get("/admin/users", authRequired, adminRequired, async (req, res, next) => {
    try {
        const keyword = String(req.query.keyword || "").trim();
        const punishStatus = String(req.query.punishStatus || "all").trim();
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 20, 1, 100);
        const offset = (page - 1) * pageSize;

        const whereParts = ["u.role <> 'admin'"];
        const params = [];
        if (keyword) {
            whereParts.push("(u.nickname LIKE ? OR u.id LIKE ?)");
            params.push(`%${keyword}%`, `%${keyword}%`);
        }
        if (punishStatus === "chat") {
            whereParts.push("EXISTS (SELECT 1 FROM user_punishments p WHERE p.user_id = u.id AND p.type = 'chat' AND p.status = 'active')");
        }
        if (punishStatus === "post") {
            whereParts.push("EXISTS (SELECT 1 FROM user_punishments p WHERE p.user_id = u.id AND p.type = 'post' AND p.status = 'active')");
        }
        const whereSql = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
            params
        );

        const [rows] = await pool.query(
            `
            SELECT u.id, u.nickname, u.email, u.role, u.avatar_url,
                   m.id AS module_id, m.title AS module_title,
                   p1.id AS post_punishment_id, p1.ends_at AS post_ends_at,
                   p2.id AS chat_punishment_id, p2.ends_at AS chat_ends_at
              FROM users u
              LEFT JOIN modules m ON m.admin_id = u.id
              LEFT JOIN user_punishments p1 ON p1.user_id = u.id AND p1.type = 'post' AND p1.status = 'active'
              LEFT JOIN user_punishments p2 ON p2.user_id = u.id AND p2.type = 'chat' AND p2.status = 'active'
              ${whereSql}
                         ORDER BY CASE u.role
                                                WHEN 'moderator' THEN 1
                                                WHEN 'sub_moderator' THEN 2
                                                WHEN 'user' THEN 3
                                                ELSE 4
                                            END ASC,
                                            u.created_at DESC
             LIMIT ? OFFSET ?
            `,
            [...params, pageSize, offset]
        );

        res.json({
            data: {
                items: rows.map((row) => ({
                    id: row.id,
                    nickname: row.nickname,
                    email: row.email,
                    role: row.role,
                    avatarUrl: row.avatar_url || "img/head/default_head.png",
                    moduleId: row.module_id,
                    moduleTitle: row.module_title,
                    postPunished: Boolean(row.post_punishment_id),
                    chatPunished: Boolean(row.chat_punishment_id),
                    postEndsAt: row.post_ends_at,
                    chatEndsAt: row.chat_ends_at
                })),
                pagination: {
                    page,
                    pageSize,
                    total: Number(countRow?.total || 0),
                    totalPages: Math.max(1, Math.ceil(Number(countRow?.total || 0) / pageSize))
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/admin/users/:id/punishments/end", authRequired, adminRequired, async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        const type = String(req.body?.type || "").trim();
        if (!targetUserId) {
            return res.status(400).json({ message: "用户参数缺失" });
        }
        if (!isValidPunishmentType(type)) {
            return res.status(400).json({ message: "处罚类型不支持" });
        }

        const [[userRow]] = await pool.query("SELECT id FROM users WHERE id = ? LIMIT 1", [targetUserId]);
        if (!userRow) {
            return res.status(404).json({ message: "用户不存在" });
        }

        const activePunishment = await getActivePunishmentByType(targetUserId, type);
        if (!activePunishment) {
            return res.status(400).json({ message: `该用户当前没有${toReadablePunishmentType(type)}处罚` });
        }

        const now = new Date();
        await pool.query(
            `
            UPDATE user_punishments
               SET status = 'ended', ended_at = ?, updated_at = ?
             WHERE id = ?
            `,
            [now, now, activePunishment.id]
        );

        const notificationId = await createNotification({
            recipientId: targetUserId,
            actorId: req.user.id,
            type: "punishment_ended",
            category: "system",
            title: `处罚结束：${toReadablePunishmentType(type)}`,
            content: `你的${toReadablePunishmentType(type)}处罚已由管理员提前结束`,
            targetType: "punishment",
            targetId: activePunishment.id
        });
        broadcastNotificationCreated(req, notificationId, targetUserId);

        return res.json({
            data: {
                id: activePunishment.id,
                userId: targetUserId,
                type,
                status: "ended",
                endedAt: now
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/admin/punishments/appeals", authRequired, adminRequired, async (req, res, next) => {
    try {
        const keyword = String(req.query.keyword || "").trim();
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 20, 1, 100);
        const offset = (page - 1) * pageSize;

        const whereParts = [
            "p.appeal_status = 'pending'",
            "p.status = 'active'"
        ];
        const params = [];
        if (keyword) {
            whereParts.push("(p.id LIKE ? OR u.nickname LIKE ? OR u.id LIKE ? OR p.reason LIKE ? OR p.appeal_reason LIKE ?)");
            params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
        }
        const whereSql = `WHERE ${whereParts.join(" AND ")}`;

        const [[countRow]] = await pool.query(
            `
            SELECT COUNT(*) AS total
              FROM user_punishments p
              JOIN users u ON u.id = p.user_id
              ${whereSql}
            `,
            params
        );

        const [rows] = await pool.query(
            `
            SELECT p.id, p.user_id, p.type, p.reason, p.status, p.starts_at, p.ends_at,
                   p.appeal_status, p.appeal_reason, p.appeal_review_reason, p.appeal_evidence_json, p.appeal_created_at,
                   u.nickname, u.role, u.avatar_url
              FROM user_punishments p
              JOIN users u ON u.id = p.user_id
              ${whereSql}
             ORDER BY p.appeal_created_at DESC, p.created_at DESC
             LIMIT ? OFFSET ?
            `,
            [...params, pageSize, offset]
        );

        const items = rows.map((row) => {
            const evidence = parseAppealEvidence(row.appeal_evidence_json);
            return {
                id: row.id,
                userId: row.user_id,
                nickname: row.nickname,
                role: row.role,
                avatarUrl: row.avatar_url || "img/head/default_head.png",
                type: row.type,
                typeLabel: toReadablePunishmentType(row.type),
                reason: row.reason,
                status: row.status,
                startsAt: row.starts_at,
                endsAt: row.ends_at,
                remainingText: buildRemainingText(row.ends_at),
                appealStatus: row.appeal_status || "none",
                appealReason: row.appeal_reason || "",
                appealReviewReason: row.appeal_review_reason || "",
                appealEvidence: evidence,
                appealCreatedAt: row.appeal_created_at
            };
        });

        return res.json({
            data: {
                items,
                pagination: {
                    page,
                    pageSize,
                    total: Number(countRow?.total || 0),
                    totalPages: Math.max(1, Math.ceil(Number(countRow?.total || 0) / pageSize))
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/admin/punishments/:id/appeal/review", authRequired, adminRequired, async (req, res, next) => {
    try {
        const punishmentId = String(req.params.id || "").trim();
        const action = String(req.body?.action || "").trim();
        const rejectReason = String(req.body?.rejectReason || "").trim();
        if (!punishmentId) {
            return res.status(400).json({ message: "处罚记录参数缺失" });
        }
        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ message: "处理动作不支持" });
        }
        if (action === "reject" && !rejectReason) {
            return res.status(400).json({ message: "请填写驳回原因" });
        }
        if (action === "reject" && Array.from(rejectReason).length > 200) {
            return res.status(400).json({ message: "驳回原因不能超过200字" });
        }

        const [[row]] = await pool.query(
            `
            SELECT id, user_id, type, status, appeal_status
              FROM user_punishments
             WHERE id = ?
             LIMIT 1
            `,
            [punishmentId]
        );
        if (!row) {
            return res.status(404).json({ message: "处罚记录不存在" });
        }
        if ((row.appeal_status || "none") !== "pending") {
            return res.status(400).json({ message: "该申述已处理或不可处理" });
        }

        const now = new Date();
        if (action === "approve") {
            await pool.query(
                `
                UPDATE user_punishments
                   SET status = 'ended',
                       ended_at = ?,
                       appeal_status = 'approved',
                       appeal_updated_at = ?,
                       updated_at = ?
                 WHERE id = ?
                `,
                [now, now, now, punishmentId]
            );
            const notificationId = await createNotification({
                recipientId: row.user_id,
                actorId: req.user.id,
                type: "appeal_approved",
                category: "system",
                title: "申述处理结果",
                content: `你的${toReadablePunishmentType(row.type)}处罚申述已通过，处罚已结束`,
                targetType: "punishment",
                targetId: punishmentId
            });
            broadcastNotificationCreated(req, notificationId, row.user_id);
            return res.json({ data: { id: punishmentId, action, appealStatus: "approved", status: "ended" } });
        }

        await pool.query(
            `
            UPDATE user_punishments
               SET appeal_status = 'rejected',
                   appeal_review_reason = ?,
                   appeal_updated_at = ?,
                   updated_at = ?
             WHERE id = ?
            `,
            [rejectReason, now, now, punishmentId]
        );
        const notificationId = await createNotification({
            recipientId: row.user_id,
            actorId: req.user.id,
            type: "appeal_rejected",
            category: "system",
            title: "申述处理结果",
            content: `你的${toReadablePunishmentType(row.type)}处罚申述已驳回，原因：${rejectReason}`,
            targetType: "punishment",
            targetId: punishmentId
        });
        broadcastNotificationCreated(req, notificationId, row.user_id);
        return res.json({ data: { id: punishmentId, action, appealStatus: "rejected", status: row.status, rejectReason } });
    } catch (error) {
        next(error);
    }
});

router.get("/admin/modules", authRequired, adminRequired, async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            `
            SELECT m.id, m.title, m.admin_id,
                   u.nickname AS moderator_name, u.role AS moderator_role
              FROM modules m
              LEFT JOIN users u ON u.id = m.admin_id
             ORDER BY m.sort_order ASC, m.created_at ASC
            `
        );
        res.json({
            data: rows.map((row) => ({
                id: row.id,
                title: row.title,
                moderator: row.admin_id
                    ? {
                        id: row.admin_id,
                        nickname: row.moderator_name || "用户",
                        role: row.moderator_role || "user"
                    }
                    : null
            }))
        });
    } catch (error) {
        next(error);
    }
});

router.post("/admin/modules/:moduleId/moderator", authRequired, adminRequired, async (req, res, next) => {
    try {
        const moduleId = String(req.params.moduleId || "").trim();
        const userId = String(req.body?.userId || "").trim();
        if (!moduleId) {
            return res.status(400).json({ message: "模块参数缺失" });
        }

        const [[moduleRow]] = await pool.query("SELECT id, title, admin_id FROM modules WHERE id = ? LIMIT 1", [moduleId]);
        if (!moduleRow) {
            return res.status(404).json({ message: "版块不存在" });
        }

        const oldModeratorId = String(moduleRow.admin_id || "").trim();
        if (!userId) {
            await pool.query("UPDATE modules SET admin_id = NULL, updated_at = ? WHERE id = ?", [new Date(), moduleId]);
            if (oldModeratorId) {
                const [[otherModule]] = await pool.query("SELECT id FROM modules WHERE admin_id = ? LIMIT 1", [oldModeratorId]);
                if (!otherModule) {
                    await pool.query(
                        "UPDATE users SET role = CASE WHEN EXISTS(SELECT 1 FROM boards b WHERE b.admin_id = users.id) THEN 'sub_moderator' ELSE 'user' END, updated_at = ? WHERE id = ? AND role = 'moderator'",
                        [new Date(), oldModeratorId]
                    );
                }
                const notificationId = await createNotification({
                    recipientId: oldModeratorId,
                    actorId: req.user.id,
                    type: "moderator_revoked",
                    category: "system",
                    title: "身份变更",
                    content: `你已被取消版块${moduleRow.title}的版主权限`,
                    targetType: "profile",
                    targetId: oldModeratorId
                });
                broadcastNotificationCreated(req, notificationId, oldModeratorId);
            }
            return res.json({ data: { moduleId, moderatorId: null } });
        }

        const [[userRow]] = await pool.query("SELECT id, nickname, role FROM users WHERE id = ? LIMIT 1", [userId]);
        if (!userRow) {
            return res.status(404).json({ message: "用户不存在" });
        }

        await pool.query("UPDATE modules SET admin_id = ?, updated_at = ? WHERE id = ?", [userId, new Date(), moduleId]);
        if (userRow.role === "user" || userRow.role === "sub_moderator") {
            await pool.query("UPDATE users SET role = 'moderator', updated_at = ? WHERE id = ?", [new Date(), userId]);
        }

        if (oldModeratorId && oldModeratorId !== userId) {
            const [[otherModule]] = await pool.query("SELECT id FROM modules WHERE admin_id = ? LIMIT 1", [oldModeratorId]);
            if (!otherModule) {
                await pool.query(
                    "UPDATE users SET role = CASE WHEN EXISTS(SELECT 1 FROM boards b WHERE b.admin_id = users.id) THEN 'sub_moderator' ELSE 'user' END, updated_at = ? WHERE id = ? AND role = 'moderator'",
                    [new Date(), oldModeratorId]
                );
            }
            const oldNotificationId = await createNotification({
                recipientId: oldModeratorId,
                actorId: req.user.id,
                type: "moderator_revoked",
                category: "system",
                title: "身份变更",
                content: `你已被取消版块${moduleRow.title}的版主权限`,
                targetType: "profile",
                targetId: oldModeratorId
            });
            broadcastNotificationCreated(req, oldNotificationId, oldModeratorId);
        }

        const notificationId = await createNotification({
            recipientId: userId,
            actorId: req.user.id,
            type: "moderator_assigned",
            category: "system",
            title: "版主通知",
            content: `你已被任命为版块${moduleRow.title}的版主`,
            targetType: "console",
            targetId: moduleId
        });
        broadcastNotificationCreated(req, notificationId, userId);

        return res.json({
            data: {
                moduleId,
                moderatorId: userId,
                moderatorName: userRow.nickname
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/admin/users/:id/punishments", authRequired, adminRequired, async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        const type = String(req.body?.type || "").trim();
        const reason = String(req.body?.reason || "").trim();

        if (!targetUserId) {
            return res.status(400).json({ message: "用户参数缺失" });
        }
        if (!isValidPunishmentType(type)) {
            return res.status(400).json({ message: "处罚类型不支持" });
        }
        if (!reason) {
            return res.status(400).json({ message: "处罚原因不能为空" });
        }
        if (Array.from(reason).length > 200) {
            return res.status(400).json({ message: "处罚原因不能超过200字" });
        }

        const [[userRow]] = await pool.query("SELECT id FROM users WHERE id = ? LIMIT 1", [targetUserId]);
        if (!userRow) {
            return res.status(404).json({ message: "用户不存在" });
        }

        const exists = await getActivePunishmentByType(targetUserId, type);
        if (exists) {
            return res.status(400).json({ message: `该用户已存在${toReadablePunishmentType(type)}处罚` });
        }

        const endsAt = calculateEndsAt(req.body || {});
        if (endsAt === undefined) {
            return res.status(400).json({ message: "处罚时长参数无效" });
        }

        const now = new Date();
        const id = createPunishmentId();
        await pool.query(
            `
            INSERT INTO user_punishments
                (id, user_id, type, reason, status, starts_at, ends_at, ended_at, created_by, created_at, updated_at, appeal_status)
            VALUES (?, ?, ?, ?, 'active', ?, ?, NULL, ?, ?, ?, 'none')
            `,
            [id, targetUserId, type, reason, now, endsAt, req.user.id, now, now]
        );

        await createPunishmentNotification(req, {
            punishmentId: id,
            recipientId: targetUserId,
            type,
            reason,
            endsAt
        });

        res.json({ data: { id, userId: targetUserId, type, reason, startsAt: now, endsAt } });
    } catch (error) {
        next(error);
    }
});

router.get("/punishments", authRequired, async (req, res, next) => {
    try {
        const status = String(req.query.status || "active").trim();
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 10, 1, 50);
        const offset = (page - 1) * pageSize;

        let whereSql = "WHERE user_id = ?";
        const params = [req.user.id];
        if (status === "appealing") {
            whereSql += " AND status = 'active' AND appeal_status = 'pending'";
        } else if (status === "ended") {
            whereSql += " AND status = 'ended'";
        } else {
            whereSql += " AND status = 'active' AND appeal_status <> 'pending'";
        }

        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM user_punishments ${whereSql}`,
            params
        );

        const [rows] = await pool.query(
            `
            SELECT id, user_id, type, reason, status, starts_at, ends_at, ended_at,
                   appeal_status, appeal_reason, appeal_review_reason, appeal_evidence_json, appeal_created_at
              FROM user_punishments
              ${whereSql}
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?
            `,
            [...params, pageSize, offset]
        );

        res.json({
            data: {
                items: rows.map(mapPunishmentRow),
                pagination: {
                    page,
                    pageSize,
                    total: Number(countRow?.total || 0),
                    totalPages: Math.max(1, Math.ceil(Number(countRow?.total || 0) / pageSize))
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/punishments/:id", authRequired, async (req, res, next) => {
    try {
        const id = String(req.params.id || "").trim();
        const [[row]] = await pool.query(
            `
            SELECT id, user_id, type, reason, status, starts_at, ends_at, ended_at,
                   appeal_status, appeal_reason, appeal_review_reason, appeal_evidence_json, appeal_created_at
              FROM user_punishments
             WHERE id = ? AND user_id = ?
             LIMIT 1
            `,
            [id, req.user.id]
        );
        if (!row) {
            return res.status(404).json({ message: "处罚记录不存在" });
        }
        return res.json({ data: mapPunishmentRow(row) });
    } catch (error) {
        next(error);
    }
});

router.post("/punishments/:id/appeal", authRequired, async (req, res, next) => {
    try {
        const id = String(req.params.id || "").trim();
        const reason = String(req.body?.reason || "").trim();
        const evidence = Array.isArray(req.body?.evidence)
            ? req.body.evidence.map((item) => String(item || "").trim()).filter(Boolean)
            : [];

        if (!reason) {
            return res.status(400).json({ message: "申述原因不能为空" });
        }
        if (Array.from(reason).length > 200) {
            return res.status(400).json({ message: "申述原因不能超过200字" });
        }
        if (evidence.length < 1 || evidence.length > 5) {
            return res.status(400).json({ message: "证据图片需上传1-5张" });
        }

        const [[row]] = await pool.query(
            "SELECT id, user_id, status, appeal_status FROM user_punishments WHERE id = ? AND user_id = ? LIMIT 1",
            [id, req.user.id]
        );
        if (!row) {
            return res.status(404).json({ message: "处罚记录不存在" });
        }
        if (row.status !== "active") {
            return res.status(400).json({ message: "处罚已结束，无法申述" });
        }
        if ((row.appeal_status || "none") !== "none") {
            return res.status(400).json({ message: "每条处罚仅允许申述一次" });
        }

        const now = new Date();
        await pool.query(
            `
            UPDATE user_punishments
               SET appeal_status = 'pending',
                   appeal_reason = ?,
                   appeal_evidence_json = ?,
                   appeal_created_at = ?,
                   appeal_updated_at = ?,
                   updated_at = ?
             WHERE id = ?
            `,
            [reason, JSON.stringify(evidence), now, now, now, id]
        );

        const [adminRows] = await pool.query(
            "SELECT id FROM users WHERE role = 'admin'"
        );
        const adminIds = Array.isArray(adminRows)
            ? adminRows.map((row) => String(row?.id || "").trim()).filter(Boolean)
            : [];
        for (const adminId of adminIds) {
            const adminNotificationId = await createNotification({
                recipientId: adminId,
                actorId: req.user.id,
                type: "appeal_submitted_admin",
                category: "interaction",
                title: "收到新的处罚申述",
                content: `${req.user.name || "有用户"} 提交了处罚申述，请尽快审核`,
                targetType: "console",
                targetId: id,
                extra: {
                    section: "appeals",
                    appealId: id,
                    userId: req.user.id
                }
            });
            broadcastNotificationCreated(req, adminNotificationId, adminId);
        }

        const notificationId = await createNotification({
            recipientId: req.user.id,
            actorId: null,
            type: "appeal_submitted",
            category: "system",
            title: "申述提交成功",
            content: "你的处罚申述正在审核中，请耐心等待管理员处理",
            targetType: "punishment",
            targetId: id
        });
        broadcastNotificationCreated(req, notificationId, req.user.id);

        return res.json({ data: { id, appealStatus: "pending" } });
    } catch (error) {
        next(error);
    }
});

export default router;
