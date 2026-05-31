import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { isUserOnline } from "../../utils/online.js";
import { enforcePunishment } from "../../utils/punishment.js";

const router = Router();

function toSafeInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

function normalizeMessageRow(row, currentUserId) {
    const senderId = String(row.sender_id || "");
    const receiverId = String(row.receiver_id || "");
    const isMine = senderId === String(currentUserId || "");
    return {
        id: row.id,
        senderId,
        receiverId,
        content: row.content,
        createdAt: row.created_at,
        isRead: Boolean(row.is_read),
        isMine
    };
}

function resolveRelationTag(following, followedBy) {
    if (following && followedBy) {
        return "friend";
    }
    if (!following && followedBy) {
        return "fan";
    }
    return "stranger";
}

async function getClearMapForUser(userId) {
    const [rows] = await pool.query(
        `
        SELECT peer_id, cleared_at
          FROM chat_session_clears
         WHERE user_id = ?
        `,
        [userId]
    );
    return new Map(
        rows
            .filter((row) => row?.peer_id && row?.cleared_at)
            .map((row) => [String(row.peer_id), new Date(row.cleared_at)])
    );
}

function isMessageVisibleAfterClear(clearAt, createdAt) {
    if (!clearAt) {
        return true;
    }
    const messageTime = new Date(createdAt || 0).getTime();
    const clearTime = new Date(clearAt || 0).getTime();
    if (Number.isNaN(messageTime) || Number.isNaN(clearTime)) {
        return true;
    }
    return messageTime > clearTime;
}

async function fetchUserBasic(userId, viewerId = "") {
    const [rows] = await pool.query(
        `
        SELECT u.id, u.nickname, u.avatar_url, u.role,
               rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                             b.name AS board_name,
                             EXISTS(
                                     SELECT 1
                                         FROM user_follows uf
                                        WHERE uf.follower_id = ?
                                            AND uf.followee_id = u.id
                                        LIMIT 1
                             ) AS following,
                             EXISTS(
                                     SELECT 1
                                         FROM user_follows uf
                                        WHERE uf.follower_id = u.id
                                            AND uf.followee_id = ?
                                        LIMIT 1
                             ) AS followed_by
          FROM users u
          LEFT JOIN role_prefixes rp ON rp.role = u.role
          LEFT JOIN boards b ON b.admin_id = u.id
         WHERE u.id = ?
         LIMIT 1
        `,
                [viewerId, viewerId, userId]
    );
    const row = rows[0];
    if (!row) {
        return null;
    }
    return {
        id: row.id,
        nickname: row.nickname,
        avatarUrl: row.avatar_url || "img/head/default_head.png",
        prefix: buildUserPrefix({
            role: row.role,
            rolePrefixLabel: row.role_prefix_label,
            rolePrefixBgColor: row.role_prefix_bg,
            rolePrefixTextColor: row.role_prefix_text,
            boardName: row.board_name
        }),
        online: isUserOnline(row.id),
        following: Boolean(row.following),
        followedBy: Boolean(row.followed_by),
        relationTag: resolveRelationTag(Boolean(row.following), Boolean(row.followed_by))
    };
}

async function getUnreadChatTotalForUser(userId) {
    const [[row]] = await pool.query(
        `
        SELECT COUNT(*) AS unread_total
          FROM chat_messages m
          LEFT JOIN chat_session_clears c
            ON c.user_id = ?
           AND c.peer_id = m.sender_id
         WHERE m.receiver_id = ?
           AND m.is_read = 0
           AND (c.cleared_at IS NULL OR m.created_at > c.cleared_at)
        `,
        [userId, userId]
    );
    return Number(row?.unread_total || 0);
}

async function broadcastUnreadTotal(app, userId) {
    const broadcast = app?.get?.("broadcast");
    if (typeof broadcast !== "function") {
        return;
    }
    const unreadTotal = await getUnreadChatTotalForUser(userId);
    broadcast({
        type: "chat-unread-updated",
        payload: {
            recipientId: userId,
            unreadTotal
        }
    });
}

function broadcastReadUpdated(app, senderId, receiverId) {
    const broadcast = app?.get?.("broadcast");
    if (typeof broadcast !== "function") {
        return;
    }
    broadcast({
        type: "chat-read-updated",
        payload: {
            senderId,
            receiverId
        }
    });
}

router.get("/chats/stats", authRequired, async (req, res, next) => {
    try {
        const userId = String(req.user.id || "");
        const unreadTotal = await getUnreadChatTotalForUser(userId);
        return res.json({
            data: {
                unreadTotal
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/chats/sessions", authRequired, async (req, res, next) => {
    try {
        const currentUserId = String(req.user.id || "");
        const maxSessions = toSafeInt(req.query.limit, 10, 1, 10);
        const clearMap = await getClearMapForUser(currentUserId);

        const [messageRows] = await pool.query(
            `
            SELECT m.id, m.sender_id, m.receiver_id, m.content, m.is_read, m.created_at,
                   su.nickname AS sender_name, su.avatar_url AS sender_avatar, su.role AS sender_role,
                   srp.label AS sender_role_prefix_label, srp.bg_color AS sender_role_prefix_bg, srp.text_color AS sender_role_prefix_text,
                   sb.name AS sender_board_name,
                                     EXISTS(
                                             SELECT 1
                                                 FROM user_follows uf
                                                WHERE uf.follower_id = ?
                                                    AND uf.followee_id = su.id
                                                LIMIT 1
                                     ) AS sender_following,
                                     EXISTS(
                                             SELECT 1
                                                 FROM user_follows uf
                                                WHERE uf.follower_id = su.id
                                                    AND uf.followee_id = ?
                                                LIMIT 1
                                     ) AS sender_followed_by,
                   ru.nickname AS receiver_name, ru.avatar_url AS receiver_avatar, ru.role AS receiver_role,
                   rrp.label AS receiver_role_prefix_label, rrp.bg_color AS receiver_role_prefix_bg, rrp.text_color AS receiver_role_prefix_text,
                                     rb.name AS receiver_board_name,
                                     EXISTS(
                                             SELECT 1
                                                 FROM user_follows uf
                                                WHERE uf.follower_id = ?
                                                    AND uf.followee_id = ru.id
                                                LIMIT 1
                                     ) AS receiver_following,
                                     EXISTS(
                                             SELECT 1
                                                 FROM user_follows uf
                                                WHERE uf.follower_id = ru.id
                                                    AND uf.followee_id = ?
                                                LIMIT 1
                                     ) AS receiver_followed_by
              FROM chat_messages m
              LEFT JOIN users su ON su.id = m.sender_id
              LEFT JOIN role_prefixes srp ON srp.role = su.role
              LEFT JOIN boards sb ON sb.admin_id = su.id
              LEFT JOIN users ru ON ru.id = m.receiver_id
              LEFT JOIN role_prefixes rrp ON rrp.role = ru.role
              LEFT JOIN boards rb ON rb.admin_id = ru.id
             WHERE m.sender_id = ? OR m.receiver_id = ?
             ORDER BY m.created_at DESC
             LIMIT 5000
            `,
                        [currentUserId, currentUserId, currentUserId, currentUserId, currentUserId, currentUserId]
        );

        const [unreadRows] = await pool.query(
            `
            SELECT sender_id AS peer_id, COUNT(*) AS unread_total
              FROM chat_messages
                            LEFT JOIN chat_session_clears c
                                ON c.user_id = ?
                             AND c.peer_id = chat_messages.sender_id
                         WHERE receiver_id = ?
                             AND is_read = 0
                             AND (c.cleared_at IS NULL OR chat_messages.created_at > c.cleared_at)
             GROUP BY sender_id
            `,
                        [currentUserId, currentUserId]
        );
        const unreadMap = new Map(unreadRows.map((row) => [String(row.peer_id), Number(row.unread_total || 0)]));

        const [pinRows] = await pool.query(
            `
            SELECT peer_id, is_pinned
              FROM chat_session_pins
             WHERE user_id = ?
            `,
            [currentUserId]
        );
        const pinMap = new Map(pinRows.map((row) => [String(row.peer_id), Boolean(row.is_pinned)]));

        const sessionsByPeer = new Map();
        for (const row of messageRows) {
            const senderId = String(row.sender_id || "");
            const receiverId = String(row.receiver_id || "");
            const peerId = senderId === currentUserId ? receiverId : senderId;
            const clearAt = clearMap.get(peerId) || null;
            if (!isMessageVisibleAfterClear(clearAt, row.created_at)) {
                continue;
            }
            if (!peerId || peerId === currentUserId || sessionsByPeer.has(peerId)) {
                continue;
            }
            const peerIsSender = peerId === senderId;
            const peerNickname = peerIsSender ? row.sender_name : row.receiver_name;
            const peerAvatar = peerIsSender ? row.sender_avatar : row.receiver_avatar;
            const peerRole = peerIsSender ? row.sender_role : row.receiver_role;
            const peerRolePrefixLabel = peerIsSender ? row.sender_role_prefix_label : row.receiver_role_prefix_label;
            const peerRolePrefixBg = peerIsSender ? row.sender_role_prefix_bg : row.receiver_role_prefix_bg;
            const peerRolePrefixText = peerIsSender ? row.sender_role_prefix_text : row.receiver_role_prefix_text;
            const peerBoardName = peerIsSender ? row.sender_board_name : row.receiver_board_name;
            const peerFollowing = peerIsSender ? Boolean(row.sender_following) : Boolean(row.receiver_following);
            const peerFollowedBy = peerIsSender ? Boolean(row.sender_followed_by) : Boolean(row.receiver_followed_by);

            sessionsByPeer.set(peerId, {
                peer: {
                    id: peerId,
                    nickname: peerNickname || "用户",
                    avatarUrl: peerAvatar || "img/head/default_head.png",
                    prefix: buildUserPrefix({
                        role: peerRole,
                        rolePrefixLabel: peerRolePrefixLabel,
                        rolePrefixBgColor: peerRolePrefixBg,
                        rolePrefixTextColor: peerRolePrefixText,
                        boardName: peerBoardName
                    }),
                    online: isUserOnline(peerId),
                    following: peerFollowing,
                    followedBy: peerFollowedBy,
                    relationTag: resolveRelationTag(peerFollowing, peerFollowedBy)
                },
                lastMessage: {
                    id: row.id,
                    content: row.content,
                    createdAt: row.created_at,
                    senderId,
                    receiverId
                },
                unreadCount: unreadMap.get(peerId) || 0,
                pinned: pinMap.get(peerId) || false
            });
        }

        const sessions = Array.from(sessionsByPeer.values())
            .sort((a, b) => {
                if (a.pinned !== b.pinned) {
                    return a.pinned ? -1 : 1;
                }
                const aTime = new Date(a.lastMessage?.createdAt || 0).getTime();
                const bTime = new Date(b.lastMessage?.createdAt || 0).getTime();
                return bTime - aTime;
            })
            .slice(0, maxSessions);

        res.json({
            data: {
                items: sessions,
                total: sessionsByPeer.size
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/chats/messages/:peerId", authRequired, async (req, res, next) => {
    try {
        const currentUserId = String(req.user.id || "");
        const peerId = String(req.params.peerId || "").trim();
        if (!peerId || peerId === currentUserId) {
            return res.status(400).json({ message: "聊天对象无效" });
        }

        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 50, 1, 100);

        const peer = await fetchUserBasic(peerId, currentUserId);
        if (!peer) {
            return res.status(404).json({ message: "聊天对象不存在" });
        }

        const [[clearRow]] = await pool.query(
            `
            SELECT cleared_at
              FROM chat_session_clears
             WHERE user_id = ? AND peer_id = ?
             LIMIT 1
            `,
            [currentUserId, peerId]
        );
        const clearAt = clearRow?.cleared_at || null;

                const [markReadResult] = await pool.query(
            `
            UPDATE chat_messages
               SET is_read = 1, read_at = ?
             WHERE sender_id = ?
               AND receiver_id = ?
               AND is_read = 0
               AND (? IS NULL OR created_at > ?)
            `,
            [new Date(), peerId, currentUserId, clearAt, clearAt]
        );
        if (Number(markReadResult?.affectedRows || 0) > 0) {
            broadcastReadUpdated(req.app, peerId, currentUserId);
            await broadcastUnreadTotal(req.app, currentUserId);
        }

        const [[countRow]] = await pool.query(
            `
            SELECT COUNT(*) AS total
              FROM chat_messages
                 WHERE (
                          (sender_id = ? AND receiver_id = ?)
                      OR (sender_id = ? AND receiver_id = ?)
                         )
               AND (? IS NULL OR created_at > ?)
            `,
            [currentUserId, peerId, peerId, currentUserId, clearAt, clearAt]
        );
        const total = Number(countRow?.total || 0);
        const offset = (page - 1) * pageSize;

        const [rows] = await pool.query(
            `
            SELECT id, sender_id, receiver_id, content, is_read, created_at
              FROM chat_messages
                         WHERE (
                                        (sender_id = ? AND receiver_id = ?)
                                 OR (sender_id = ? AND receiver_id = ?)
                                     )
               AND (? IS NULL OR created_at > ?)
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?
            `,
            [currentUserId, peerId, peerId, currentUserId, clearAt, clearAt, pageSize, offset]
        );

        const messages = rows
            .map((row) => normalizeMessageRow(row, currentUserId))
            .reverse();

        res.json({
            data: {
                peer,
                items: messages,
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

router.post("/chats/messages/:peerId", authRequired, async (req, res, next) => {
    try {
        const senderId = String(req.user.id || "");
        const peerId = String(req.params.peerId || "").trim();
        if (!peerId || peerId === senderId) {
            return res.status(400).json({ message: "聊天对象无效" });
        }
        if (await enforcePunishment(req, res, senderId, "chat")) {
            return;
        }
        const content = String(req.body?.content || "").trim();
        if (!content) {
            return res.status(400).json({ message: "消息不能为空" });
        }
        if (content.length > 500) {
            return res.status(400).json({ message: "消息不能超过500字" });
        }

        const receiver = await fetchUserBasic(peerId, senderId);
        if (!receiver) {
            return res.status(404).json({ message: "聊天对象不存在" });
        }
        const sender = await fetchUserBasic(senderId, peerId);
        if (!sender) {
            return res.status(404).json({ message: "发送者不存在" });
        }

        const [[followRow]] = await pool.query(
            `
            SELECT
                EXISTS(
                    SELECT 1
                      FROM user_follows
                     WHERE follower_id = ? AND followee_id = ?
                     LIMIT 1
                ) AS following,
                EXISTS(
                    SELECT 1
                      FROM user_follows
                     WHERE follower_id = ? AND followee_id = ?
                     LIMIT 1
                ) AS followed_by
            `,
            [senderId, peerId, peerId, senderId]
        );
        const following = Boolean(followRow?.following);
        const followedBy = Boolean(followRow?.followed_by);
        const isMutualFollow = following && followedBy;

        let limitHint = false;
        if (!isMutualFollow) {
            const [[historyRow]] = await pool.query(
                `
                SELECT
                    EXISTS(
                        SELECT 1
                          FROM chat_messages
                         WHERE sender_id = ? AND receiver_id = ?
                         LIMIT 1
                    ) AS has_sent_before,
                    EXISTS(
                        SELECT 1
                          FROM chat_messages
                         WHERE sender_id = ? AND receiver_id = ?
                         LIMIT 1
                    ) AS has_received_reply
                `,
                [senderId, peerId, peerId, senderId]
            );
            const hasSentBefore = Boolean(historyRow?.has_sent_before);
            const hasReceivedReply = Boolean(historyRow?.has_received_reply);
            if (hasSentBefore && !hasReceivedReply) {
                return res.status(403).json({ message: "在对方回关或回复你之前，你只能发送一条信息" });
            }
            limitHint = !hasReceivedReply;
        }

        const id = uuidv4();
        const createdAt = new Date();
        await pool.query(
            `
            INSERT INTO chat_messages (id, sender_id, receiver_id, content, is_read, created_at, read_at)
            VALUES (?, ?, ?, ?, 0, ?, NULL)
            `,
            [id, senderId, peerId, content, createdAt]
        );

        const payload = {
            id,
            senderId,
            receiverId: peerId,
            content,
            createdAt,
            isRead: false
        };

        const broadcast = req.app?.get?.("broadcast");
        if (typeof broadcast === "function") {
            broadcast({
                type: "chat-message-created",
                payload: {
                    ...payload,
                    sender,
                    receiver
                }
            });
            const unreadTotal = await getUnreadChatTotalForUser(peerId);
            broadcast({
                type: "chat-unread-updated",
                payload: {
                    recipientId: peerId,
                    unreadTotal
                }
            });
        }

        res.json({
            data: {
                ...payload,
                isMine: true,
                limitHint,
                sender,
                receiver
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/chats/sessions/:peerId/pin", authRequired, async (req, res, next) => {
    try {
        const userId = String(req.user.id || "");
        const peerId = String(req.params.peerId || "").trim();
        if (!peerId || peerId === userId) {
            return res.status(400).json({ message: "聊天对象无效" });
        }

        const peer = await fetchUserBasic(peerId, userId);
        if (!peer) {
            return res.status(404).json({ message: "聊天对象不存在" });
        }

        const pinned = Boolean(req.body?.pinned);
        const now = new Date();
        await pool.query(
            `
            INSERT INTO chat_session_pins (user_id, peer_id, is_pinned, updated_at)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE is_pinned = VALUES(is_pinned), updated_at = VALUES(updated_at)
            `,
            [userId, peerId, pinned ? 1 : 0, now]
        );

        res.json({ data: { peerId, pinned } });
    } catch (error) {
        next(error);
    }
});

router.post("/chats/sessions/:peerId/read", authRequired, async (req, res, next) => {
    try {
        const userId = String(req.user.id || "");
        const peerId = String(req.params.peerId || "").trim();
        if (!peerId || peerId === userId) {
            return res.status(400).json({ message: "聊天对象无效" });
        }

        const [[clearRow]] = await pool.query(
            `
            SELECT cleared_at
              FROM chat_session_clears
             WHERE user_id = ? AND peer_id = ?
             LIMIT 1
            `,
            [userId, peerId]
        );
        const clearAt = clearRow?.cleared_at || null;

        const [updateResult] = await pool.query(
            `
            UPDATE chat_messages
               SET is_read = 1, read_at = ?
             WHERE sender_id = ?
               AND receiver_id = ?
               AND is_read = 0
               AND (? IS NULL OR created_at > ?)
            `,
            [new Date(), peerId, userId, clearAt, clearAt]
        );

        if (Number(updateResult?.affectedRows || 0) > 0) {
            broadcastReadUpdated(req.app, peerId, userId);
        }
        await broadcastUnreadTotal(req.app, userId);

        return res.json({
            data: {
                peerId,
                read: Number(updateResult?.affectedRows || 0)
            }
        });
    } catch (error) {
        next(error);
    }
});

router.post("/chats/read-all", authRequired, async (req, res, next) => {
    try {
        const userId = String(req.user.id || "");
        const [unreadSenderRows] = await pool.query(
            `
            SELECT DISTINCT m.sender_id
              FROM chat_messages m
              LEFT JOIN chat_session_clears c
                ON c.user_id = ?
               AND c.peer_id = m.sender_id
             WHERE m.receiver_id = ?
               AND m.is_read = 0
               AND (c.cleared_at IS NULL OR m.created_at > c.cleared_at)
            `,
            [userId, userId]
        );

        const [updateResult] = await pool.query(
            `
            UPDATE chat_messages m
              LEFT JOIN chat_session_clears c
                ON c.user_id = ?
               AND c.peer_id = m.sender_id
               SET m.is_read = 1,
                   m.read_at = ?
             WHERE m.receiver_id = ?
               AND m.is_read = 0
               AND (c.cleared_at IS NULL OR m.created_at > c.cleared_at)
            `,
            [userId, new Date(), userId]
        );

        unreadSenderRows.forEach((row) => {
            const senderId = String(row?.sender_id || "").trim();
            if (senderId) {
                broadcastReadUpdated(req.app, senderId, userId);
            }
        });

        const broadcast = req.app?.get?.("broadcast");
        if (typeof broadcast === "function") {
            broadcast({
                type: "chat-read-all-updated",
                payload: {
                    readerId: userId
                }
            });
        }
        await broadcastUnreadTotal(req.app, userId);

        return res.json({
            data: {
                read: Number(updateResult?.affectedRows || 0)
            }
        });
    } catch (error) {
        next(error);
    }
});

router.delete("/chats/messages/:peerId", authRequired, async (req, res, next) => {
    try {
        const userId = String(req.user.id || "");
        const peerId = String(req.params.peerId || "").trim();
        if (!peerId || peerId === userId) {
            return res.status(400).json({ message: "聊天对象无效" });
        }

        const now = new Date();
        await pool.query(
            `
            INSERT INTO chat_session_clears (user_id, peer_id, cleared_at, updated_at)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE cleared_at = VALUES(cleared_at), updated_at = VALUES(updated_at)
            `,
            [userId, peerId, now, now]
        );
        await pool.query(
            "DELETE FROM chat_session_pins WHERE user_id = ? AND peer_id = ?",
            [userId, peerId]
        );

        res.json({ data: { peerId, deleted: 1 } });
    } catch (error) {
        next(error);
    }
});

export default router;
