import { Router } from "express";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { mapNotificationRow } from "../../utils/notification.js";
import {
    resolveNotificationCounters,
    invalidateNotificationCountersCache
} from "../../utils/notificationCounters.js";

const router = Router();

function broadcastCounterChanged(req, recipientId, counters) {
    const broadcast = req.app?.get?.("broadcast");
    if (typeof broadcast !== "function") {
        return;
    }
    broadcast({
        type: "notification-counter-updated",
        payload: {
            recipientId,
            unreadTotal: Number(counters?.unreadTotal || 0),
            counters: counters || null
        }
    });
}

function normalizeFilter(value) {
    const filter = String(value || "all").trim();
    const allowed = new Set(["all", "unread", "read", "comment", "follow", "like", "appeal", "system"]);
    return allowed.has(filter) ? filter : "all";
}

function buildFilterWhere(filter) {
    switch (filter) {
        case "unread":
            return { clause: "n.is_read = 0", params: [] };
        case "read":
            return { clause: "n.is_read = 1", params: [] };
        case "comment":
            return { clause: "n.type IN ('thread_commented', 'comment_replied')", params: [] };
        case "follow":
            return { clause: "n.type IN ('followed', 'follow_back')", params: [] };
        case "like":
            return { clause: "n.type IN ('thread_liked', 'comment_liked', 'reply_liked')", params: [] };
        case "appeal":
            return { clause: "n.type IN ('appeal_submitted_admin')", params: [] };
        case "system":
            return { clause: "n.category = 'system'", params: [] };
        case "all":
        default:
            return { clause: "1 = 1", params: [] };
    }
}


router.get("/notifications/stats", authRequired, async (req, res, next) => {
    try {
        const counters = await resolveNotificationCounters(req.user.id);
        res.json({ data: counters });
    } catch (error) {
        next(error);
    }
});

router.get("/notifications", authRequired, async (req, res, next) => {
    try {
        const filter = normalizeFilter(req.query.filter);
        const page = Math.max(1, Number(req.query.page || 1));
        const pageSize = Math.max(1, Math.min(50, Number(req.query.pageSize || 20)));
        const offset = (page - 1) * pageSize;
        const where = buildFilterWhere(filter);

        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM notifications n WHERE n.recipient_id = ? AND ${where.clause}`,
            [req.user.id, ...where.params]
        );
        const total = Number(countRow?.total || 0);

        const [rows] = await pool.query(
            `
                        SELECT n.*, u.nickname AS actor_name, u.avatar_url AS actor_avatar, u.role AS actor_role,
                                     rp.label AS actor_role_prefix_label, rp.bg_color AS actor_role_prefix_bg, rp.text_color AS actor_role_prefix_text,
                                                                         am.module_title AS actor_module_title,
                                                                         ab.board_name AS actor_board_name
              FROM notifications n
              LEFT JOIN users u ON u.id = n.actor_id
                            LEFT JOIN role_prefixes rp ON rp.role = u.role
                                                        LEFT JOIN (
                                                                SELECT m2.admin_id, MIN(m2.title) AS module_title
                                                                    FROM modules m2
                                                                 GROUP BY m2.admin_id
                                                        ) am ON am.admin_id = u.id
                                                        LEFT JOIN (
                                                                SELECT b2.admin_id, MIN(b2.name) AS board_name
                                                                    FROM boards b2
                                                                 GROUP BY b2.admin_id
                                                        ) ab ON ab.admin_id = u.id
             WHERE n.recipient_id = ?
               AND ${where.clause}
             ORDER BY n.created_at DESC
             LIMIT ? OFFSET ?
            `,
            [req.user.id, ...where.params, pageSize, offset]
        );

        const counters = await resolveNotificationCounters(req.user.id);

        res.json({
            data: {
                items: rows.map(mapNotificationRow),
                pagination: {
                    page,
                    pageSize,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / pageSize))
                },
                filter,
                counters
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/notifications/:id/read", authRequired, async (req, res, next) => {
    try {
        const notificationId = String(req.params.id || "").trim();
        if (!notificationId) {
            return res.status(400).json({ message: "缺少消息ID" });
        }
        const now = new Date();
        await pool.query(
            "UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND recipient_id = ?",
            [now, notificationId, req.user.id]
        );
        invalidateNotificationCountersCache(req.user.id);
        const counters = await resolveNotificationCounters(req.user.id);
        broadcastCounterChanged(req, req.user.id, counters);
        res.json({ data: { id: notificationId, isRead: true, counters } });
    } catch (error) {
        next(error);
    }
});

router.post("/notifications/read-all", authRequired, async (req, res, next) => {
    try {
        const filter = normalizeFilter(req.body?.filter);
        const where = buildFilterWhere(filter);
        const now = new Date();
        const [result] = await pool.query(
            `
            UPDATE notifications n
               SET n.is_read = 1, n.read_at = ?
             WHERE n.recipient_id = ?
               AND n.is_read = 0
               AND ${where.clause}
            `,
            [now, req.user.id, ...where.params]
        );
                invalidateNotificationCountersCache(req.user.id);
                const counters = await resolveNotificationCounters(req.user.id);
        broadcastCounterChanged(req, req.user.id, counters);
        res.json({ data: { updated: Number(result?.affectedRows || 0), counters } });
    } catch (error) {
        next(error);
    }
});

router.delete("/notifications/clear", authRequired, async (req, res, next) => {
    try {
        const filter = normalizeFilter(req.body?.filter);
        const where = buildFilterWhere(filter);
        const [result] = await pool.query(
            `
            DELETE n FROM notifications n
             WHERE n.recipient_id = ?
               AND ${where.clause}
            `,
            [req.user.id, ...where.params]
        );
                invalidateNotificationCountersCache(req.user.id);
                const counters = await resolveNotificationCounters(req.user.id);
        broadcastCounterChanged(req, req.user.id, counters);
        res.json({ data: { deleted: Number(result?.affectedRows || 0), counters } });
    } catch (error) {
        next(error);
    }
});

export default router;
