import { Router } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { isUserOnline } from "../../utils/online.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";

const router = Router();
dotenv.config();
const jwtSecret = process.env.JWT_SECRET || "dev-secret";

function getUserFromRequest(req) {
    const auth = req.headers.authorization || "";
    const token = auth.replace("Bearer ", "");
    if (!token) {
        return null;
    }
    try {
        return jwt.verify(token, jwtSecret);
    } catch (error) {
        return null;
    }
}

function formatDayKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}${month}${day}`;
}

router.get("/threads/:id", async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const user = getUserFromRequest(req);
        const userId = user?.id || null;
        const params = [];
        let likeJoin = "";
        let likeField = "NULL AS liked";
        let followFields = "FALSE AS author_following, FALSE AS author_followed_by";
        if (userId) {
            likeJoin = "LEFT JOIN thread_likes tl ON tl.thread_id = t.id AND tl.user_id = ?";
            likeField = "tl.user_id IS NOT NULL AS liked";
            params.push(userId);
            followFields = `
                EXISTS(
                    SELECT 1 FROM user_follows uf
                     WHERE uf.follower_id = ?
                       AND uf.followee_id = t.author_id
                ) AS author_following,
                EXISTS(
                    SELECT 1 FROM user_follows uf
                     WHERE uf.follower_id = t.author_id
                       AND uf.followee_id = ?
                ) AS author_followed_by
            `;
            params.push(userId, userId);
        }
        const [rows] = await pool.query(
            `
                  SELECT t.id, t.title, t.summary, t.content, t.status, t.published_at, t.updated_at, t.author_id, t.author_email, t.tags, t.created_at, t.view_count, t.board_id,
                      u.nickname AS author_name, u.role,
                       u.avatar_url AS author_avatar,
                      rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                      am.module_title AS author_module_title,
                      ab.board_name AS author_board_name,
                      b.name AS board_name,
                                            m.title AS module_name,
                      (SELECT COUNT(*) FROM thread_likes tlc WHERE tlc.thread_id = t.id) AS like_count,
                      ${followFields},
                       ${likeField}
                FROM threads t
                LEFT JOIN users u ON u.id = t.author_id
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
                  LEFT JOIN boards b ON b.id = t.board_id
                                    LEFT JOIN modules m ON m.id = b.module_id
                ${likeJoin}
                WHERE t.id = ? AND t.status = 'published'
                LIMIT 1
            `,
            [...params, threadId]
        );
        const thread = rows[0];
        if (!thread) {
            return res.status(404).json({ message: "未找到主题" });
        }
        const [[commentCountRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM comments WHERE thread_id = ?",
            [threadId]
        );
        
        // 安全解析tags字段
        let tags = [];
        try {
            if (thread.tags) {
                if (typeof thread.tags === 'object') {
                    tags = thread.tags;
                } else if (typeof thread.tags === 'string') {
                    tags = JSON.parse(thread.tags);
                }
            }
        } catch (error) {
            console.error(`解析tags失败 (${thread.id}):`, thread.tags, error.message);
            if (typeof thread.tags === 'string') {
                tags = thread.tags.split(',').map(t => t.trim()).filter(Boolean);
            }
        }
        
        const data = {
            id: thread.id,
            title: thread.title,
            summary: thread.summary,
            content: thread.content || "",
            author: thread.author_name || thread.author_email,
            authorId: thread.author_id,
            authorAvatar: thread.author_avatar || "img/head/default_head.png",
            authorPrefix: buildUserPrefix({
                role: thread.role,
                rolePrefixLabel: thread.role_prefix_label,
                rolePrefixBgColor: thread.role_prefix_bg,
                rolePrefixTextColor: thread.role_prefix_text,
                boardName: thread.role === "sub_moderator" ? thread.author_board_name : thread.author_module_title
            }),
            authorOnline: isUserOnline(thread.author_id),
            time: thread.created_at,
            updatedAt: thread.updated_at,
            publishedAt: thread.published_at,
            tags,
            boardId: thread.board_id,
            boardName: thread.board_name,
            moduleName: thread.module_name,
            commentCount: Number(commentCountRow?.total || 0),
            viewCount: Number(thread.view_count || 0),
            likeCount: Number(thread.like_count || 0),
            liked: Boolean(thread.liked),
            authorFollowing: Boolean(thread.author_following),
            authorFollowedBy: Boolean(thread.author_followed_by),
            authorFollowState: Boolean(thread.author_following) && Boolean(thread.author_followed_by)
                ? "mutual"
                : Boolean(thread.author_following)
                    ? "following"
                    : Boolean(thread.author_followed_by)
                        ? "followedBy"
                        : "none"
        };
        return res.json({ data });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:id/likes", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [[existingLike]] = await pool.query(
            "SELECT id FROM thread_likes WHERE thread_id = ? AND user_id = ? LIMIT 1",
            [threadId, req.user.id]
        );
        const [[threadRow]] = await pool.query(
            "SELECT id, author_id, title FROM threads WHERE id = ? AND status = 'published'",
            [threadId]
        );
        if (!threadRow) {
            return res.status(404).json({ message: "未找到主题" });
        }

        const likeId = uuidv4();
        const createdAt = new Date();
        await pool.query(
            "INSERT INTO thread_likes (id, thread_id, user_id, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at",
            [likeId, threadId, req.user.id, createdAt]
        );

        if (!existingLike && String(threadRow.author_id) !== String(req.user.id)) {
            const notificationId = await createNotification({
                recipientId: threadRow.author_id,
                actorId: req.user.id,
                type: "thread_liked",
                category: "interaction",
                title: "帖子收到点赞",
                content: `${req.user.name || "有用户"} 赞了你的帖子《${threadRow.title || "未命名帖子"}》`,
                targetType: "thread",
                targetId: threadId
            });
            broadcastNotificationCreated(req, notificationId, threadRow.author_id);
        }

        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM thread_likes WHERE thread_id = ?",
            [threadId]
        );

        req.app.get("broadcast")({
            type: "thread-like-updated",
            payload: {
                threadId,
                userId: req.user.id,
                liked: true,
                likeCount: Number(countRow?.total || 0)
            }
        });

        res.json({ data: { liked: true, likeCount: Number(countRow?.total || 0) } });
    } catch (error) {
        next(error);
    }
});

router.delete("/threads/:id/likes", authRequired, async (req, res, next) => {
    try {
        const threadId = req.params.id;
        await pool.query("DELETE FROM thread_likes WHERE thread_id = ? AND user_id = ?", [threadId, req.user.id]);
        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM thread_likes WHERE thread_id = ?",
            [threadId]
        );

        req.app.get("broadcast")({
            type: "thread-like-updated",
            payload: {
                threadId,
                userId: req.user.id,
                liked: false,
                likeCount: Number(countRow?.total || 0)
            }
        });

        res.json({ data: { liked: false, likeCount: Number(countRow?.total || 0) } });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:id/views", async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const [[threadRow]] = await pool.query(
            "SELECT id, author_id, view_count FROM threads WHERE id = ? AND status = 'published'",
            [threadId]
        );
        if (!threadRow) {
            return res.status(404).json({ message: "未找到主题" });
        }

        const user = getUserFromRequest(req);
        if (user && String(user.id) === String(threadRow.author_id)) {
            return res.json({
                data: {
                    viewCount: Number(threadRow.view_count || 0),
                    guestId: null
                }
            });
        }
        const now = new Date();
        let viewerType = "guest";
        let viewerId = String(req.headers["x-guest-id"] || "").trim();
        const dayKey = formatDayKey(now);

        if (user) {
            viewerType = "user";
            viewerId = user.id;
        } else if (!viewerId) {
            viewerId = uuidv4();
        }

        const [insertResult] = await pool.query(
            "INSERT IGNORE INTO thread_views (id, thread_id, viewer_type, viewer_id, day_key, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            [uuidv4(), threadId, viewerType, viewerId, dayKey, now]
        );

        if (Number(insertResult?.affectedRows || 0) === 1) {
            await pool.query("UPDATE threads SET view_count = view_count + 1 WHERE id = ?", [threadId]);
        }

        const [[viewRow]] = await pool.query("SELECT view_count FROM threads WHERE id = ?", [threadId]);
        res.json({
            data: {
                viewCount: Number(viewRow?.view_count || 0),
                guestId: viewerType === "guest" ? viewerId : null
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
