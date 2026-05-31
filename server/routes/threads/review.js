import { Router } from "express";
import pool from "../../db/pool.js";
import { adminRequired, authRequired } from "../../middlewares/auth.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";

const router = Router();

function toSafeInt(value, defaultValue, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return defaultValue;
    }
    return Math.min(Math.max(parsed, min), max);
}

function parseTags(value) {
    if (!value) {
        return [];
    }
    try {
        const parsed = typeof value === "string" ? JSON.parse(value) : value;
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item || "").trim()).filter(Boolean);
        }
    } catch (error) {
        // ignore
    }
    return [];
}

router.get("/admin/threads/reviews", authRequired, adminRequired, async (req, res, next) => {
    try {
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 10, 1, 100);
        const offset = (page - 1) * pageSize;
        const keyword = String(req.query.keyword || "").trim();
        const statusInput = String(req.query.status || "pending").trim();
        const status = ["pending", "rejected", "all"].includes(statusInput) ? statusInput : "pending";

        const whereParts = [];
        const params = [];
        if (status !== "all") {
            whereParts.push("t.status = ?");
            params.push(status);
        }
        if (keyword) {
            whereParts.push("(t.title LIKE ? OR t.summary LIKE ? OR u.nickname LIKE ? OR t.id LIKE ?)");
            const like = `%${keyword}%`;
            params.push(like, like, like, like);
        }
        const whereSql = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM threads t LEFT JOIN users u ON u.id = t.author_id ${whereSql}`,
            params
        );

        const [rows] = await pool.query(
            `
            SELECT t.id, t.title, t.summary, t.content, t.status, t.tags,
                   t.created_at, t.updated_at, t.published_at,
                   t.review_reject_reason, t.reviewed_at, t.reviewed_by,
                   t.author_id, u.nickname AS author_name,
                   b.name AS board_name, m.title AS module_name
              FROM threads t
              LEFT JOIN users u ON u.id = t.author_id
              LEFT JOIN boards b ON b.id = t.board_id
              LEFT JOIN modules m ON m.id = b.module_id
              ${whereSql}
             ORDER BY t.created_at DESC
             LIMIT ? OFFSET ?
            `,
            [...params, pageSize, offset]
        );

        const total = Number(countRow?.total || 0);
        res.json({
            data: {
                items: rows.map((row) => ({
                    id: row.id,
                    title: row.title,
                    summary: row.summary,
                    content: row.content || "",
                    status: row.status,
                    tags: parseTags(row.tags),
                    createdAt: row.created_at,
                    updatedAt: row.updated_at,
                    publishedAt: row.published_at,
                    reviewRejectReason: row.review_reject_reason || "",
                    reviewedAt: row.reviewed_at,
                    reviewedBy: row.reviewed_by,
                    authorId: row.author_id,
                    authorName: row.author_name || "用户",
                    boardName: row.board_name,
                    moduleName: row.module_name
                })),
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

router.post("/admin/threads/:id/review", authRequired, adminRequired, async (req, res, next) => {
    try {
        const threadId = String(req.params.id || "").trim();
        const action = String(req.body?.action || "").trim();
        const rejectReason = String(req.body?.rejectReason || "").trim();

        if (!threadId) {
            return res.status(400).json({ message: "缺少帖子ID" });
        }
        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ message: "审核动作不合法" });
        }
        if (action === "reject") {
            if (!rejectReason) {
                return res.status(400).json({ message: "请填写驳回原因" });
            }
            if (Array.from(rejectReason).length > 200) {
                return res.status(400).json({ message: "驳回原因不能超过200字" });
            }
        }

        const [[threadRow]] = await pool.query(
            "SELECT id, title, status, author_id, published_at FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        if (!threadRow) {
            return res.status(404).json({ message: "帖子不存在" });
        }
        if (threadRow.status !== "pending") {
            return res.status(400).json({ message: "仅可审核待审核帖子" });
        }

        const now = new Date();
        if (action === "approve") {
            const publishedAt = threadRow.published_at || now;
            await pool.query(
                "UPDATE threads SET status = 'published', published_at = ?, review_reject_reason = NULL, reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?",
                [publishedAt, now, req.user.id, now, threadId]
            );

            const notificationId = await createNotification({
                recipientId: threadRow.author_id,
                actorId: req.user.id,
                type: "thread_review_approved",
                category: "system",
                title: "帖子审核通过",
                content: "审核成功，您的帖子已发布，点击查看",
                targetType: "thread",
                targetId: threadId
            });
            broadcastNotificationCreated(req, notificationId, threadRow.author_id);

            return res.json({
                data: {
                    id: threadId,
                    action,
                    status: "published",
                    publishedAt
                }
            });
        }

        await pool.query(
            "UPDATE threads SET status = 'rejected', review_reject_reason = ?, reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?",
            [rejectReason, now, req.user.id, now, threadId]
        );

        const notificationId = await createNotification({
            recipientId: threadRow.author_id,
            actorId: req.user.id,
            type: "thread_review_rejected",
            category: "system",
            title: "帖子审核未通过",
            content: "你的帖子审核未通过，点击查看驳回原因",
            targetType: "profile",
            targetId: threadRow.author_id,
            extra: {
                rejectReason,
                threadId,
                threadTitle: threadRow.title || "未命名帖子"
            }
        });
        broadcastNotificationCreated(req, notificationId, threadRow.author_id);

        return res.json({
            data: {
                id: threadId,
                action,
                status: "rejected",
                rejectReason
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
