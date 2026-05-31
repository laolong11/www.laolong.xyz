import { Router } from "express";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { deleteThreadById } from "../../utils/threadCleanup.js";
import { broadcastNotificationCreated, createBulkNotifications, createNotification } from "../../utils/notification.js";
import { generateUniqueThreadId } from "../../utils/idGenerator.js";
import { enforcePunishment } from "../../utils/punishment.js";

const router = Router();
const TITLE_LIMIT = 50;
const SUMMARY_LIMIT = 100;
const CONTENT_LIMIT = 5000;
const TAG_LIMIT = 5;

function getContentTextLength(content) {
    const normalized = String(content || "")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    return Array.from(normalized).length;
}

async function notifyAdminsForReview(req, threadId, title) {
    const [rows] = await pool.query("SELECT id FROM users WHERE role = 'admin'");
    const adminIds = (rows || []).map((row) => String(row.id || "").trim()).filter(Boolean);
    if (!adminIds.length) {
        return;
    }

    const notifications = await createBulkNotifications({
        recipientIds: adminIds,
        actorId: req.user.id,
        type: "thread_review_pending_admin",
        category: "system",
        title: "帖子待审核",
        content: `有新帖子《${title || "未命名帖子"}》提交审核，请及时处理`,
        targetType: "console",
        targetId: threadId,
        extra: {
            consolePath: `/console/content?threadId=${encodeURIComponent(String(threadId || ""))}`,
            threadId,
            threadTitle: title || "未命名帖子"
        }
    });

    notifications.forEach((item) => {
        broadcastNotificationCreated(req, item.id, item.recipientId);
    });
}

router.post("/threads", authRequired, async (req, res, next) => {
    try {
        if (await enforcePunishment(req, res, req.user.id, "post")) {
            return;
        }
        const title = String(req.body.title || "").trim();
        const summary = String(req.body.summary || "").trim();
        const content = String(req.body.content || "").trim();
        const requestedStatus = req.body.status === "draft" ? "draft" : "published";
        const status = requestedStatus === "draft" ? "draft" : "pending";
          const boardId = String(req.body.boardId || "").trim();
        const tags = Array.isArray(req.body.tags)
            ? req.body.tags
                  .map((tag) => String(tag || "").trim())
                  .filter((tag) => tag && tag !== "全部")
            : [];
        const uniqueTags = Array.from(new Set(tags));
        if (title.length > TITLE_LIMIT) {
            return res.status(400).json({ message: `标题不可超过${TITLE_LIMIT}字` });
        }
        if (summary.length > SUMMARY_LIMIT) {
            return res.status(400).json({ message: `摘要不可超过${SUMMARY_LIMIT}字` });
        }
        if (getContentTextLength(content) > CONTENT_LIMIT) {
            return res.status(400).json({ message: `正文不可超过${CONTENT_LIMIT}字` });
        }
        if (uniqueTags.length > TAG_LIMIT) {
            return res.status(400).json({ message: `标签最多选择${TAG_LIMIT}个` });
        }
        if (requestedStatus === "published" && !title) {
            return res.status(400).json({ message: "标题为必填项" });
        }
        if (!boardId) {
            return res.status(400).json({ message: "版块为必填项" });
        }
        const [[boardRow]] = await pool.query("SELECT id FROM boards WHERE id = ? LIMIT 1", [boardId]);
        if (!boardRow) {
            return res.status(400).json({ message: "小版块不存在" });
        }
        const threadId = await generateUniqueThreadId(pool);
        const createdAt = new Date();
        const publishedAt = status === "published" ? createdAt : null;
        const tagJson = JSON.stringify(uniqueTags);
        await pool.query(
            "INSERT INTO threads (id, title, summary, content, status, published_at, author_id, author_email, tags, board_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                threadId,
                title || "未命名草稿",
                summary || "",
                content,
                status,
                publishedAt,
                req.user.id,
                req.user.email || "",
                tagJson,
                boardId,
                createdAt,
                createdAt
            ]
        );
        const notificationId = await createNotification({
            recipientId: req.user.id,
            actorId: req.user.id,
            type: status === "draft" ? "post_published" : "post_review_submitted",
            category: "system",
            title: status === "draft" ? "草稿保存成功" : "已提交审核",
            content: status === "draft"
                ? `你的草稿《${title || "未命名草稿"}》已保存`
                : `你的帖子《${title || "未命名草稿"}》已提交审核，请耐心等待`,
            targetType: status === "draft" ? "thread" : "profile",
            targetId: status === "draft" ? threadId : req.user.id
        });
        broadcastNotificationCreated(req, notificationId, req.user.id);
        if (status === "pending") {
            await notifyAdminsForReview(req, threadId, title || "未命名帖子");
        }
        res.json({
            data: {
                id: threadId,
                title: title || "未命名草稿",
                summary: summary || "",
                content,
                status,
                publishedAt,
                author: req.user.name,
                authorId: req.user.id,
                time: createdAt,
                tags: uniqueTags,
                boardId
            }
        });
    } catch (error) {
        next(error);
    }
});

router.put("/threads/:id", authRequired, async (req, res, next) => {
    try {
        if (await enforcePunishment(req, res, req.user.id, "post")) {
            return;
        }
        const threadId = req.params.id;
        const title = String(req.body.title || "").trim();
        const summary = String(req.body.summary || "").trim();
        const content = String(req.body.content || "").trim();
        const requestedStatus = req.body.status === "draft" ? "draft" : "published";
        const status = requestedStatus === "draft" ? "draft" : "pending";
          const boardId = String(req.body.boardId || "").trim();
        const tags = Array.isArray(req.body.tags)
            ? req.body.tags
                  .map((tag) => String(tag || "").trim())
                  .filter((tag) => tag && tag !== "全部")
            : [];
        const uniqueTags = Array.from(new Set(tags));
        if (title.length > TITLE_LIMIT) {
            return res.status(400).json({ message: `标题不可超过${TITLE_LIMIT}字` });
        }
        if (summary.length > SUMMARY_LIMIT) {
            return res.status(400).json({ message: `摘要不可超过${SUMMARY_LIMIT}字` });
        }
        if (getContentTextLength(content) > CONTENT_LIMIT) {
            return res.status(400).json({ message: `正文不可超过${CONTENT_LIMIT}字` });
        }
        if (uniqueTags.length > TAG_LIMIT) {
            return res.status(400).json({ message: `标签最多选择${TAG_LIMIT}个` });
        }
        if (requestedStatus === "published" && !title) {
            return res.status(400).json({ message: "标题为必填项" });
        }
        if (!boardId) {
            return res.status(400).json({ message: "版块为必填项" });
        }
        const [[boardRow]] = await pool.query("SELECT id FROM boards WHERE id = ? LIMIT 1", [boardId]);
        if (!boardRow) {
            return res.status(400).json({ message: "小版块不存在" });
        }

        const [rows] = await pool.query(
            "SELECT id, author_id, status, published_at FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const existing = rows[0];
        if (!existing) {
            return res.status(404).json({ message: "未找到主题" });
        }
        if (existing.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限修改" });
        }

        const updatedAt = new Date();
        let publishedAt = null;
        if (status === "published") {
            publishedAt = existing.published_at || updatedAt;
        }
        const tagJson = JSON.stringify(uniqueTags);

        await pool.query(
            "UPDATE threads SET title = ?, summary = ?, content = ?, status = ?, published_at = ?, review_reject_reason = NULL, reviewed_at = NULL, reviewed_by = NULL, tags = ?, board_id = ?, updated_at = ? WHERE id = ?",
            [
                title || "未命名草稿",
                summary || "",
                content,
                status,
                publishedAt,
                tagJson,
                boardId,
                updatedAt,
                threadId
            ]
        );

        if (status === "pending") {
            const notificationId = await createNotification({
                recipientId: req.user.id,
                actorId: req.user.id,
                type: "post_review_submitted",
                category: "system",
                title: "已提交审核",
                content: `你的帖子《${title || "未命名草稿"}》已提交审核，请耐心等待`,
                targetType: "profile",
                targetId: req.user.id
            });
            broadcastNotificationCreated(req, notificationId, req.user.id);
            await notifyAdminsForReview(req, threadId, title || "未命名帖子");
        }

        return res.json({
            data: {
                id: threadId,
                title: title || "未命名草稿",
                summary: summary || "",
                content,
                status,
                publishedAt,
                time: updatedAt,
                tags: uniqueTags,
                boardId
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/threads/:id/edit", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [rows] = await pool.query(
            "SELECT id, title, summary, content, status, published_at, created_at, updated_at, tags, author_id, board_id FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const thread = rows[0];
        if (!thread) {
            return res.status(404).json({ message: "未找到主题" });
        }
        if (thread.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限查看" });
        }
        let tags = [];
        try {
            tags = thread.tags ? JSON.parse(thread.tags) : [];
        } catch (error) {
            tags = [];
        }
        return res.json({
            data: {
                id: thread.id,
                title: thread.title,
                summary: thread.summary,
                content: thread.content || "",
                status: thread.status,
                publishedAt: thread.published_at,
                createdAt: thread.created_at,
                updatedAt: thread.updated_at,
                tags,
                boardId: thread.board_id
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:id/trash", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [rows] = await pool.query(
            "SELECT id, author_id, status FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const thread = rows[0];
        if (!thread) {
            return res.status(404).json({ message: "未找到主题" });
        }
        if (thread.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限删除" });
        }
        if (thread.status === "trash") {
            return res.json({ data: { id: threadId, status: "trash" } });
        }
        const now = new Date();
        await pool.query(
            "UPDATE threads SET status = 'trash', deleted_at = ?, updated_at = ? WHERE id = ?",
            [now, now, threadId]
        );
        return res.json({ data: { id: threadId, status: "trash", deletedAt: now } });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:id/restore", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [rows] = await pool.query(
            "SELECT id, author_id, status FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const thread = rows[0];
        if (!thread) {
            return res.status(404).json({ message: "未找到主题" });
        }
        if (thread.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限修改" });
        }
        if (thread.status !== "trash") {
            return res.status(400).json({ message: "仅回收站帖子可还原" });
        }
        const now = new Date();
        await pool.query(
            "UPDATE threads SET status = 'draft', deleted_at = NULL, updated_at = ? WHERE id = ?",
            [now, threadId]
        );
        return res.json({ data: { id: threadId, status: "draft" } });
    } catch (error) {
        next(error);
    }
});

router.delete("/threads/trash/clear", authRequired, async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            "SELECT id FROM threads WHERE author_id = ? AND status = 'trash'",
            [req.user.id]
        );
        const threadIds = (rows || []).map((row) => String(row.id || "").trim()).filter(Boolean);
        for (const threadId of threadIds) {
            await deleteThreadById(threadId);
        }
        return res.json({
            data: {
                deletedCount: threadIds.length
            }
        });
    } catch (error) {
        next(error);
    }
});

router.delete("/threads/:id/permanent", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [rows] = await pool.query(
            "SELECT id, author_id, status FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const thread = rows[0];
        if (!thread) {
            return res.status(404).json({ message: "未找到主题" });
        }
        if (thread.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限删除" });
        }
        if (![
            "trash",
            "draft"
        ].includes(thread.status)) {
            return res.status(400).json({ message: "仅草稿或回收站帖子可永久删除" });
        }
        await deleteThreadById(threadId);
        return res.json({ data: { id: threadId, deleted: true } });
    } catch (error) {
        next(error);
    }
});

export default router;
