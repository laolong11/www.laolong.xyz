import { v4 as uuidv4 } from "uuid";
import { Router } from "express";
import pool from "../../db/pool.js";
import { adminRequired, authRequired } from "../../middlewares/auth.js";
import { broadcastNotificationCreated, createBulkNotifications } from "../../utils/notification.js";

const router = Router();

function normalizeAnnouncement(row) {
    return {
        id: row.id,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

function toSafeInt(value, defaultValue, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) {
        return defaultValue;
    }
    return Math.min(max, Math.max(min, parsed));
}

function normalizeAnnouncementPayload(body = {}) {
    return {
        content: String(body.content || "").trim()
    };
}

router.get("/announcements", async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            "SELECT id, content, created_at, updated_at FROM announcements ORDER BY created_at DESC"
        );
        const data = rows.map(normalizeAnnouncement);
        res.json({ data });
    } catch (error) {
        next(error);
    }
});

router.get("/admin/announcements", authRequired, adminRequired, async (req, res, next) => {
    try {
        const keyword = String(req.query.keyword || "").trim();
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 10, 1, 100);
        const offset = (page - 1) * pageSize;
        const whereParts = [];
        const params = [];

        if (keyword) {
            whereParts.push("content LIKE ?");
            params.push(`%${keyword}%`);
        }

        const whereSql = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM announcements ${whereSql}`,
            params
        );
        const [rows] = await pool.query(
            `
                        SELECT id, content, created_at, updated_at
              FROM announcements
              ${whereSql}
                         ORDER BY created_at DESC
             LIMIT ? OFFSET ?
            `,
            [...params, pageSize, offset]
        );

        const total = Number(countRow?.total || 0);
        res.json({
            data: {
                items: rows.map(normalizeAnnouncement),
                pagination: {
                    page,
                    pageSize,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / pageSize))
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/admin/announcements", authRequired, adminRequired, async (req, res, next) => {
    try {
        const { content } = normalizeAnnouncementPayload(req.body);
        if (!content) {
            return res.status(400).json({ message: "公告内容不能为空" });
        }
        if (content.length > 255) {
            return res.status(400).json({ message: "公告内容不能超过255字" });
        }

        const now = new Date();
        const id = uuidv4();
        await pool.query(
            "INSERT INTO announcements (id, content, sort_order, created_at, updated_at) VALUES (?, ?, 0, ?, ?)",
            [id, content, now, now]
        );

        const [userRows] = await pool.query("SELECT id FROM users");
        const notifications = await createBulkNotifications({
            recipientIds: userRows.map((row) => row.id),
            actorId: req.user.id,
            type: "announcement_published",
            category: "system",
            title: "公告通知",
            content
        });
        notifications.forEach((item) => {
            broadcastNotificationCreated(req, item.id, item.recipientId);
        });

        res.status(201).json({
            data: {
                id,
                content,
                createdAt: now,
                updatedAt: now,
                notifiedUsers: notifications.length
            }
        });
    } catch (error) {
        next(error);
    }
});

router.put("/admin/announcements/:id", authRequired, adminRequired, async (req, res, next) => {
    try {
        const id = String(req.params.id || "").trim();
        const { content } = normalizeAnnouncementPayload(req.body);
        if (!id) {
            return res.status(400).json({ message: "缺少公告ID" });
        }
        if (!content) {
            return res.status(400).json({ message: "公告内容不能为空" });
        }
        if (content.length > 255) {
            return res.status(400).json({ message: "公告内容不能超过255字" });
        }

        const now = new Date();
        const [result] = await pool.query(
            "UPDATE announcements SET content = ?, updated_at = ? WHERE id = ?",
            [content, now, id]
        );
        if (!Number(result?.affectedRows || 0)) {
            return res.status(404).json({ message: "公告不存在" });
        }

        res.json({
            data: {
                id,
                content,
                updatedAt: now
            }
        });
    } catch (error) {
        next(error);
    }
});

router.delete("/admin/announcements/:id", authRequired, adminRequired, async (req, res, next) => {
    try {
        const id = String(req.params.id || "").trim();
        if (!id) {
            return res.status(400).json({ message: "缺少公告ID" });
        }

        const [result] = await pool.query("DELETE FROM announcements WHERE id = ?", [id]);
        if (!Number(result?.affectedRows || 0)) {
            return res.status(404).json({ message: "公告不存在" });
        }

        res.json({ data: { id } });
    } catch (error) {
        next(error);
    }
});

export default router;
