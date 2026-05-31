import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { isUserOnline } from "../../utils/online.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { enforcePunishment } from "../../utils/punishment.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";

dotenv.config();

const router = Router();
const jwtSecret = process.env.JWT_SECRET || "dev-secret";
const DEFAULT_COMMENT_PAGE_SIZE = 10;
const DEFAULT_REPLY_PAGE_SIZE = 3;
const COMMENT_CONTENT_LIMIT = 500;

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

function toSafeInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

async function fetchReplies({ commentId, page, pageSize, userId }) {
    const offset = (page - 1) * pageSize;
    const params = [];
    let likeJoin = "";
    let likeField = "NULL AS liked";
    let followField = "FALSE AS author_following, FALSE AS author_followed_by";
    if (userId) {
        likeJoin = "LEFT JOIN reply_likes rl ON rl.reply_id = r.id AND rl.user_id = ?";
        likeField = "rl.user_id IS NOT NULL AS liked";
        params.push(userId);
        followField = `
            EXISTS(
                SELECT 1 FROM user_follows uf
                 WHERE uf.follower_id = ?
                   AND uf.followee_id = r.author_id
            ) AS author_following,
            EXISTS(
                SELECT 1 FROM user_follows uf
                 WHERE uf.follower_id = r.author_id
                   AND uf.followee_id = ?
            ) AS author_followed_by
        `;
        params.push(userId, userId);
    }

    const [rows] = await pool.query(
        `
                                 SELECT r.id, r.comment_id, r.thread_id, r.author_id, r.author_name, r.reply_to_name, r.content, r.created_at,
                                     u.avatar_url, u.role,
                                     rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                                      am.module_title AS author_module_title,
                                      ab.board_name AS author_board_name,
                   ${followField},
                   (SELECT COUNT(*) FROM reply_likes rlc WHERE rlc.reply_id = r.id) AS like_count,
                   ${likeField}
              FROM comment_replies r
              LEFT JOIN users u ON u.id = r.author_id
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
              ${likeJoin}
             WHERE r.comment_id = ?
               ORDER BY like_count DESC, r.created_at DESC
             LIMIT ? OFFSET ?
        `,
        [...params, commentId, pageSize, offset]
    );

    return rows.map((reply) => ({
        id: reply.id,
        commentId: reply.comment_id,
        threadId: reply.thread_id,
        author: reply.author_name,
        authorId: reply.author_id,
        replyToName: reply.reply_to_name,
        avatarUrl: reply.avatar_url || "img/head/default_head.png",
        authorPrefix: buildUserPrefix({
            role: reply.role,
            rolePrefixLabel: reply.role_prefix_label,
            rolePrefixBgColor: reply.role_prefix_bg,
            rolePrefixTextColor: reply.role_prefix_text,
            boardName: reply.role === "sub_moderator" ? reply.author_board_name : reply.author_module_title
        }),
        authorOnline: isUserOnline(reply.author_id),
        content: reply.content,
        time: reply.created_at,
        likeCount: Number(reply.like_count || 0),
        liked: Boolean(reply.liked),
        authorFollowing: Boolean(reply.author_following),
        authorFollowedBy: Boolean(reply.author_followed_by),
        authorFollowState: Boolean(reply.author_following) && Boolean(reply.author_followed_by)
            ? "mutual"
            : Boolean(reply.author_following)
                ? "following"
                : Boolean(reply.author_followed_by)
                    ? "followedBy"
                    : "none"
    }));
}

router.get("/threads/:id/comments", async (req, res, next) => {
    try {
        const threadId = req.params.id;
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, DEFAULT_COMMENT_PAGE_SIZE, 1, 50);
        const replyPageSize = toSafeInt(req.query.replyPageSize, DEFAULT_REPLY_PAGE_SIZE, 1, 20);
        const user = getUserFromRequest(req);
        const userId = user?.id || null;

        const [[totalRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM comments WHERE thread_id = ?",
            [threadId]
        );
        const total = Number(totalRow?.total || 0);

        const offset = (page - 1) * pageSize;
        const commentParams = [];
        let likeJoin = "";
        let likeField = "NULL AS liked";
        let followField = "FALSE AS author_following, FALSE AS author_followed_by";
        if (userId) {
            likeJoin = "LEFT JOIN comment_likes cl ON cl.comment_id = c.id AND cl.user_id = ?";
            likeField = "cl.user_id IS NOT NULL AS liked";
            commentParams.push(userId);
            followField = `
                EXISTS(
                    SELECT 1 FROM user_follows uf
                     WHERE uf.follower_id = ?
                       AND uf.followee_id = c.author_id
                ) AS author_following,
                EXISTS(
                    SELECT 1 FROM user_follows uf
                     WHERE uf.follower_id = c.author_id
                       AND uf.followee_id = ?
                ) AS author_followed_by
            `;
            commentParams.push(userId, userId);
        }

        const [commentRows] = await pool.query(
            `
                 SELECT c.id, c.thread_id, c.author_id, c.author_name, c.content, c.created_at,
                       u.avatar_url, u.role,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                                             am.module_title AS author_module_title,
                                             ab.board_name AS author_board_name,
                       ${followField},
                       (SELECT COUNT(*) FROM comment_replies r WHERE r.comment_id = c.id) AS reply_count,
                       (SELECT COUNT(*) FROM comment_likes clc WHERE clc.comment_id = c.id) AS like_count,
                       ${likeField}
                  FROM comments c
                  LEFT JOIN users u ON u.id = c.author_id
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
                  ${likeJoin}
                 WHERE c.thread_id = ?
                                    ORDER BY like_count DESC, reply_count DESC, c.created_at DESC
                 LIMIT ? OFFSET ?
            `,
            [...commentParams, threadId, pageSize, offset]
        );

        const comments = [];
        for (const comment of commentRows) {
            const replies = await fetchReplies({
                commentId: comment.id,
                page: 1,
                pageSize: replyPageSize,
                userId
            });
            comments.push({
                id: comment.id,
                threadId: comment.thread_id,
                author: comment.author_name,
                authorId: comment.author_id,
                avatarUrl: comment.avatar_url || "img/head/default_head.png",
                authorPrefix: buildUserPrefix({
                    role: comment.role,
                    rolePrefixLabel: comment.role_prefix_label,
                    rolePrefixBgColor: comment.role_prefix_bg,
                    rolePrefixTextColor: comment.role_prefix_text,
                    boardName: comment.role === "sub_moderator" ? comment.author_board_name : comment.author_module_title
                }),
                authorOnline: isUserOnline(comment.author_id),
                content: comment.content,
                time: comment.created_at,
                replyCount: Number(comment.reply_count || 0),
                likeCount: Number(comment.like_count || 0),
                liked: Boolean(comment.liked),
                authorFollowing: Boolean(comment.author_following),
                authorFollowedBy: Boolean(comment.author_followed_by),
                authorFollowState: Boolean(comment.author_following) && Boolean(comment.author_followed_by)
                    ? "mutual"
                    : Boolean(comment.author_following)
                        ? "following"
                        : Boolean(comment.author_followed_by)
                            ? "followedBy"
                            : "none",
                replies
            });
        }

        res.json({
            data: {
                page,
                pageSize,
                total,
                comments,
                replyPageSize
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/threads/:threadId/comments/:commentId/replies", async (req, res, next) => {
    try {
        const { threadId, commentId } = req.params;
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, DEFAULT_REPLY_PAGE_SIZE, 1, 20);
        const user = getUserFromRequest(req);
        const userId = user?.id || null;

        const [[totalRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM comment_replies WHERE comment_id = ? AND thread_id = ?",
            [commentId, threadId]
        );
        const total = Number(totalRow?.total || 0);

        const replies = await fetchReplies({
            commentId,
            page,
            pageSize,
            userId
        });

        res.json({
            data: {
                page,
                pageSize,
                total,
                replies
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:id/comments", authRequired, async (req, res, next) => {
    try {
        if (await enforcePunishment(req, res, req.user.id, "chat")) {
            return;
        }
        const threadId = req.params.id;
        const [threads] = await pool.query("SELECT id, author_id, title FROM threads WHERE id = ?", [threadId]);
        if (threads.length === 0) {
            return res.status(404).json({ message: "未找到主题" });
        }
        const thread = threads[0];
        const content = String(req.body.content || "").trim();
        if (!content) {
            return res.status(400).json({ message: "评论内容不能为空" });
        }
        if (Array.from(content).length > COMMENT_CONTENT_LIMIT) {
            return res.status(400).json({ message: `评论内容不能超过${COMMENT_CONTENT_LIMIT}字` });
        }

        const [users] = await pool.query(
            `
                SELECT u.nickname, u.avatar_url, u.role,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       am.module_title AS author_module_title,
                       ab.board_name AS author_board_name
                  FROM users u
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
                 WHERE u.id = ?
            `,
            [req.user.id]
        );
        const user = users[0];
        if (!user) {
            return res.status(404).json({ message: "用户不存在" });
        }

        const id = uuidv4();
        const createdAt = new Date();
        await pool.query(
            "INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            [id, threadId, req.user.id, user.nickname, content, createdAt]
        );
        if (String(thread.author_id) !== String(req.user.id)) {
            const notificationId = await createNotification({
                recipientId: thread.author_id,
                actorId: req.user.id,
                type: "thread_commented",
                category: "interaction",
                title: "帖子收到评论",
                content: `${user.nickname} 评论了你的帖子《${thread.title || "未命名帖子"}》`,
                targetType: "thread",
                targetId: threadId,
                extra: {
                    commentId: id,
                    contentSnippet: content.slice(0, 120)
                }
            });
            broadcastNotificationCreated(req, notificationId, thread.author_id);
        }
        const payload = {
            id,
            threadId,
            author: user.nickname,
            authorId: req.user.id,
            avatarUrl: user.avatar_url || "img/head/default_head.png",
            authorPrefix: buildUserPrefix({
                role: user.role,
                rolePrefixLabel: user.role_prefix_label,
                rolePrefixBgColor: user.role_prefix_bg,
                rolePrefixTextColor: user.role_prefix_text,
                boardName: user.role === "sub_moderator" ? user.author_board_name : user.author_module_title
            }),
            authorOnline: isUserOnline(req.user.id),
            content,
            time: createdAt,
            replyCount: 0,
            likeCount: 0,
            liked: false,
            authorFollowing: false,
            authorFollowedBy: false,
            authorFollowState: "none",
            replies: []
        };
        req.app.get("broadcast")({ type: "new-comment", payload });
        res.json({ data: payload });
    } catch (error) {
        next(error);
    }
});

router.post("/threads/:threadId/comments/:commentId/replies", authRequired, async (req, res, next) => {
    try {
        if (await enforcePunishment(req, res, req.user.id, "chat")) {
            return;
        }
        const { threadId, commentId } = req.params;
        const content = String(req.body.content || "").trim();
        if (!content) {
            return res.status(400).json({ message: "回复内容不能为空" });
        }
        if (Array.from(content).length > COMMENT_CONTENT_LIMIT) {
            return res.status(400).json({ message: `回复内容不能超过${COMMENT_CONTENT_LIMIT}字` });
        }

        const [[commentRow]] = await pool.query(
            "SELECT id, author_id, author_name FROM comments WHERE id = ? AND thread_id = ?",
            [commentId, threadId]
        );
        if (!commentRow) {
            return res.status(404).json({ message: "未找到评论" });
        }

        const [users] = await pool.query(
            `
                SELECT u.nickname, u.avatar_url, u.role,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       am.module_title AS author_module_title,
                       ab.board_name AS author_board_name
                  FROM users u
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
                 WHERE u.id = ?
            `,
            [req.user.id]
        );
        const user = users[0];
        if (!user) {
            return res.status(404).json({ message: "用户不存在" });
        }

        const replyToNameRaw = String(req.body.replyToName || "").trim();
        const replyToName = replyToNameRaw ? replyToNameRaw.slice(0, 60) : commentRow.author_name;
        const replyToIdRaw = String(req.body.replyToId || "").trim();
        let replyTarget = null;
        if (replyToIdRaw) {
            const [[replyRow]] = await pool.query(
                "SELECT id, author_id, content FROM comment_replies WHERE id = ? AND comment_id = ? AND thread_id = ? LIMIT 1",
                [replyToIdRaw, commentId, threadId]
            );
            replyTarget = replyRow || null;
        }

        const id = uuidv4();
        const createdAt = new Date();
        await pool.query(
            "INSERT INTO comment_replies (id, thread_id, comment_id, author_id, author_name, reply_to_name, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [id, threadId, commentId, req.user.id, user.nickname, replyToName, content, createdAt]
        );

        const [[threadRow]] = await pool.query(
            "SELECT id, title FROM threads WHERE id = ? LIMIT 1",
            [threadId]
        );
        const recipientId = replyTarget?.author_id || commentRow.author_id;
        if (String(recipientId) !== String(req.user.id)) {
            const notificationId = await createNotification({
                recipientId,
                actorId: req.user.id,
                type: "comment_replied",
                category: "interaction",
                title: "评论收到回复",
                content: `${user.nickname} 回复了你在《${threadRow?.title || "帖子"}》下的评论`,
                targetType: "thread",
                targetId: threadId,
                extra: {
                    commentId,
                    replyId: id,
                    contentSnippet: content.slice(0, 120),
                    replyToId: replyTarget?.id || null,
                    replyToContentSnippet: replyTarget?.content ? String(replyTarget.content).slice(0, 120) : null
                }
            });
            broadcastNotificationCreated(req, notificationId, recipientId);
        }

        const payload = {
            id,
            threadId,
            commentId,
            author: user.nickname,
            authorId: req.user.id,
            replyToName,
            avatarUrl: user.avatar_url || "img/head/default_head.png",
            authorPrefix: buildUserPrefix({
                role: user.role,
                rolePrefixLabel: user.role_prefix_label,
                rolePrefixBgColor: user.role_prefix_bg,
                rolePrefixTextColor: user.role_prefix_text,
                boardName: user.role === "sub_moderator" ? user.author_board_name : user.author_module_title
            }),
            authorOnline: isUserOnline(req.user.id),
            content,
            time: createdAt,
            likeCount: 0,
            liked: false,
            authorFollowing: false,
            authorFollowedBy: false,
            authorFollowState: "none"
        };
        req.app.get("broadcast")({ type: "new-reply", payload });
        res.json({ data: payload });
    } catch (error) {
        next(error);
    }
});

router.post("/comments/:id/likes", authRequired, async (req, res, next) => {
    try {
        const commentId = req.params.id;
        const [[existingLike]] = await pool.query(
            "SELECT id FROM comment_likes WHERE comment_id = ? AND user_id = ? LIMIT 1",
            [commentId, req.user.id]
        );
        const [[commentRow]] = await pool.query("SELECT id, thread_id, author_id FROM comments WHERE id = ?", [commentId]);
        if (!commentRow) {
            return res.status(404).json({ message: "未找到评论" });
        }

        const likeId = uuidv4();
        const createdAt = new Date();
        await pool.query(
            "INSERT INTO comment_likes (id, comment_id, user_id, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at",
            [likeId, commentId, req.user.id, createdAt]
        );

        if (!existingLike && String(commentRow.author_id) !== String(req.user.id)) {
            const notificationId = await createNotification({
                recipientId: commentRow.author_id,
                actorId: req.user.id,
                type: "comment_liked",
                category: "interaction",
                title: "评论收到点赞",
                content: `${req.user.name || "有用户"} 赞了你的评论`,
                targetType: "thread",
                targetId: commentRow.thread_id,
                extra: {
                    commentId
                }
            });
            broadcastNotificationCreated(req, notificationId, commentRow.author_id);
        }

        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM comment_likes WHERE comment_id = ?",
            [commentId]
        );

        req.app.get("broadcast")({
            type: "comment-like-updated",
            payload: {
                threadId: commentRow.thread_id,
                commentId,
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

router.delete("/comments/:id/likes", authRequired, async (req, res, next) => {
    try {
        const commentId = req.params.id;
        const [[commentRow]] = await pool.query("SELECT id, thread_id FROM comments WHERE id = ?", [commentId]);
        if (!commentRow) {
            return res.status(404).json({ message: "未找到评论" });
        }
        await pool.query("DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?", [commentId, req.user.id]);
        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM comment_likes WHERE comment_id = ?",
            [commentId]
        );

        req.app.get("broadcast")({
            type: "comment-like-updated",
            payload: {
                threadId: commentRow.thread_id,
                commentId,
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

router.post("/replies/:id/likes", authRequired, async (req, res, next) => {
    try {
        const replyId = req.params.id;
        const [[existingLike]] = await pool.query(
            "SELECT id FROM reply_likes WHERE reply_id = ? AND user_id = ? LIMIT 1",
            [replyId, req.user.id]
        );
        const [[replyRow]] = await pool.query("SELECT id, comment_id, thread_id, author_id FROM comment_replies WHERE id = ?", [replyId]);
        if (!replyRow) {
            return res.status(404).json({ message: "未找到回复" });
        }

        const likeId = uuidv4();
        const createdAt = new Date();
        await pool.query(
            "INSERT INTO reply_likes (id, reply_id, user_id, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at",
            [likeId, replyId, req.user.id, createdAt]
        );

        if (!existingLike && String(replyRow.author_id) !== String(req.user.id)) {
            const notificationId = await createNotification({
                recipientId: replyRow.author_id,
                actorId: req.user.id,
                type: "reply_liked",
                category: "interaction",
                title: "回复收到点赞",
                content: `${req.user.name || "有用户"} 赞了你的回复`,
                targetType: "thread",
                targetId: replyRow.thread_id,
                extra: {
                    commentId: replyRow.comment_id,
                    replyId
                }
            });
            broadcastNotificationCreated(req, notificationId, replyRow.author_id);
        }

        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM reply_likes WHERE reply_id = ?",
            [replyId]
        );

        req.app.get("broadcast")({
            type: "reply-like-updated",
            payload: {
                threadId: replyRow.thread_id,
                commentId: replyRow.comment_id,
                replyId,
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

router.delete("/replies/:id/likes", authRequired, async (req, res, next) => {
    try {
        const replyId = req.params.id;
        const [[replyRow]] = await pool.query("SELECT id, comment_id, thread_id FROM comment_replies WHERE id = ?", [replyId]);
        if (!replyRow) {
            return res.status(404).json({ message: "未找到回复" });
        }
        await pool.query("DELETE FROM reply_likes WHERE reply_id = ? AND user_id = ?", [replyId, req.user.id]);
        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM reply_likes WHERE reply_id = ?",
            [replyId]
        );

        req.app.get("broadcast")({
            type: "reply-like-updated",
            payload: {
                threadId: replyRow.thread_id,
                commentId: replyRow.comment_id,
                replyId,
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

router.delete("/comments/:id", authRequired, async (req, res, next) => {
    try {
        const commentId = req.params.id;
        const [[commentRow]] = await pool.query(
            "SELECT id, author_id FROM comments WHERE id = ?",
            [commentId]
        );
        if (!commentRow) {
            return res.status(404).json({ message: "未找到评论" });
        }
        if (commentRow.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限删除" });
        }

        await pool.query(
            "DELETE rl FROM reply_likes rl INNER JOIN comment_replies r ON rl.reply_id = r.id WHERE r.comment_id = ?",
            [commentId]
        );
        await pool.query("DELETE FROM comment_replies WHERE comment_id = ?", [commentId]);
        await pool.query("DELETE FROM comment_likes WHERE comment_id = ?", [commentId]);
        await pool.query("DELETE FROM comments WHERE id = ?", [commentId]);

        res.json({ data: { id: commentId } });
    } catch (error) {
        next(error);
    }
});

router.delete("/replies/:id", authRequired, async (req, res, next) => {
    try {
        const replyId = req.params.id;
        const [[replyRow]] = await pool.query(
            "SELECT id, author_id FROM comment_replies WHERE id = ?",
            [replyId]
        );
        if (!replyRow) {
            return res.status(404).json({ message: "未找到回复" });
        }
        if (replyRow.author_id !== req.user.id) {
            return res.status(403).json({ message: "无权限删除" });
        }

        await pool.query("DELETE FROM reply_likes WHERE reply_id = ?", [replyId]);
        await pool.query("DELETE FROM comment_replies WHERE id = ?", [replyId]);

        res.json({ data: { id: replyId } });
    } catch (error) {
        next(error);
    }
});

export default router;
