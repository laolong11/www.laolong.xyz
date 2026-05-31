import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { isUserOnline } from "../../utils/online.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";

dotenv.config();

const router = Router();
const jwtSecret = process.env.JWT_SECRET || "dev-secret";

function parseThreadTags(value) {
    if (!value) {
        return [];
    }
    if (Array.isArray(value)) {
        return value.map((item) => String(item || "").trim()).filter(Boolean);
    }
    if (typeof value === "object") {
        return Object.values(value).map((item) => String(item || "").trim()).filter(Boolean);
    }
    if (typeof value !== "string") {
        return [];
    }

    const raw = value.trim();
    if (!raw) {
        return [];
    }

    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item || "").trim()).filter(Boolean);
        }
        if (typeof parsed === "string") {
            return parsed.split(",").map((item) => item.trim()).filter(Boolean);
        }
    } catch (error) {
        return raw.split(",").map((item) => item.trim()).filter(Boolean);
    }

    return [];
}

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

function resolveFollowState(following, followedBy) {
    if (following && followedBy) {
        return "mutual";
    }
    if (following) {
        return "following";
    }
    if (followedBy) {
        return "followedBy";
    }
    return "none";
}

function broadcastFollowChanged(req, payload) {
    const broadcast = req.app?.get?.("broadcast");
    if (typeof broadcast !== "function") {
        return;
    }
    broadcast({
        type: "user-follow-changed",
        payload
    });
}

async function fetchUserProfile(targetUserId, viewerId = null) {
    const params = [targetUserId];
    let followSql = "FALSE AS following, FALSE AS followed_by";
    if (viewerId) {
        followSql = `
            EXISTS(
                SELECT 1 FROM user_follows uf
                 WHERE uf.follower_id = ?
                   AND uf.followee_id = u.id
            ) AS following,
            EXISTS(
                SELECT 1 FROM user_follows uf
                 WHERE uf.follower_id = u.id
                   AND uf.followee_id = ?
            ) AS followed_by
        `;
        params.unshift(viewerId, viewerId);
    }

    const [rows] = await pool.query(
        `
            SELECT u.id, u.nickname, u.email, u.role, u.avatar_url, u.gender, u.region, u.bio, u.birth_date,
                   u.education_school, u.education_major, u.education_level, u.education_enroll_date,
                     u.show_gender, u.show_region, u.show_birth_date,
                     u.show_education_school, u.show_education_major, u.show_education_level, u.show_education_enroll_date,
                   rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                                     am.module_title AS author_module_title,
                                     ab.board_name AS author_board_name,
                   (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id) AS following_count,
                   (SELECT COUNT(*) FROM user_follows uf WHERE uf.followee_id = u.id) AS follower_count,
                   ${followSql}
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
             LIMIT 1
        `,
        params
    );

    const user = rows[0];
    if (!user) {
        return null;
    }

    const following = Boolean(user.following);
    const followedBy = Boolean(user.followed_by);
    const isSelfView = Boolean(viewerId) && String(viewerId) === String(user.id);
    const canShow = (flag) => isSelfView || Boolean(flag);

    return {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        role: user.role,
        prefix: buildUserPrefix({
            role: user.role,
            rolePrefixLabel: user.role_prefix_label,
            rolePrefixBgColor: user.role_prefix_bg,
            rolePrefixTextColor: user.role_prefix_text,
            boardName: user.role === "sub_moderator" ? user.author_board_name : user.author_module_title
        }),
        avatarUrl: user.avatar_url || "img/head/default_head.png",
        online: isUserOnline(user.id),
        gender: canShow(user.show_gender) ? user.gender : null,
        region: canShow(user.show_region) ? user.region : null,
        bio: user.bio,
        birthDate: canShow(user.show_birth_date) ? user.birth_date : null,
        education: {
            school: canShow(user.show_education_school) ? user.education_school : null,
            major: canShow(user.show_education_major) ? user.education_major : null,
            level: canShow(user.show_education_level) ? user.education_level : null,
            enrollDate: canShow(user.show_education_enroll_date) ? user.education_enroll_date : null
        },
        profileVisibility: {
            gender: Boolean(user.show_gender),
            region: Boolean(user.show_region),
            birthDate: Boolean(user.show_birth_date),
            school: Boolean(user.show_education_school),
            major: Boolean(user.show_education_major),
            level: Boolean(user.show_education_level),
            enrollDate: Boolean(user.show_education_enroll_date)
        },
        followingCount: Number(user.following_count || 0),
        followerCount: Number(user.follower_count || 0),
        following,
        followedBy,
        followState: resolveFollowState(following, followedBy)
    };
}

router.post("/users/:id/follow", authRequired, async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        if (!targetUserId) {
            return res.status(400).json({ message: "缺少目标用户ID" });
        }
        if (targetUserId === req.user.id) {
            return res.status(400).json({ message: "不能关注自己" });
        }

        const [[target]] = await pool.query("SELECT id FROM users WHERE id = ? LIMIT 1", [targetUserId]);
        if (!target) {
            return res.status(404).json({ message: "用户不存在" });
        }

        await pool.query(
            "INSERT INTO user_follows (id, follower_id, followee_id, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at",
            [uuidv4(), req.user.id, targetUserId, new Date()]
        );

        const [[reverseFollowRow]] = await pool.query(
            "SELECT id FROM user_follows WHERE follower_id = ? AND followee_id = ? LIMIT 1",
            [targetUserId, req.user.id]
        );
        const action = reverseFollowRow ? "follow_back" : "follow";
        const notificationId = await createNotification({
            recipientId: targetUserId,
            actorId: req.user.id,
            type: reverseFollowRow ? "follow_back" : "followed",
            category: "interaction",
            title: reverseFollowRow ? "你关注的人回关了你" : "你有新的关注者",
            content: reverseFollowRow
                ? `${req.user.name || "有用户"} 回关了你`
                : `${req.user.name || "有用户"} 关注了你`,
            targetType: "user",
            targetId: req.user.id
        });
        broadcastNotificationCreated(req, notificationId, targetUserId);

        const profile = await fetchUserProfile(targetUserId, req.user.id);
        const reverseProfile = await fetchUserProfile(req.user.id, targetUserId);
        broadcastFollowChanged(req, {
            actorId: String(req.user.id),
            targetUserId: String(targetUserId),
            action,
            actorView: {
                following: Boolean(profile?.following),
                followedBy: Boolean(profile?.followedBy)
            },
            targetView: {
                following: Boolean(reverseProfile?.following),
                followedBy: Boolean(reverseProfile?.followedBy)
            },
            at: new Date().toISOString()
        });
        return res.json({ data: { followState: profile.followState, following: profile.following, followedBy: profile.followedBy } });
    } catch (error) {
        next(error);
    }
});

router.delete("/users/:id/follow", authRequired, async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        if (!targetUserId) {
            return res.status(400).json({ message: "缺少目标用户ID" });
        }
        if (targetUserId === req.user.id) {
            return res.status(400).json({ message: "不能取关自己" });
        }

        await pool.query("DELETE FROM user_follows WHERE follower_id = ? AND followee_id = ?", [req.user.id, targetUserId]);

        const profile = await fetchUserProfile(targetUserId, req.user.id);
        if (!profile) {
            return res.status(404).json({ message: "用户不存在" });
        }
        const reverseProfile = await fetchUserProfile(req.user.id, targetUserId);
        broadcastFollowChanged(req, {
            actorId: String(req.user.id),
            targetUserId: String(targetUserId),
            action: "unfollow",
            actorView: {
                following: Boolean(profile?.following),
                followedBy: Boolean(profile?.followedBy)
            },
            targetView: {
                following: Boolean(reverseProfile?.following),
                followedBy: Boolean(reverseProfile?.followedBy)
            },
            at: new Date().toISOString()
        });
        return res.json({ data: { followState: profile.followState, following: profile.following, followedBy: profile.followedBy } });
    } catch (error) {
        next(error);
    }
});

router.get("/users/:id/profile", async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        if (!targetUserId) {
            return res.status(400).json({ message: "缺少目标用户ID" });
        }
        const viewer = getUserFromRequest(req);
        const profile = await fetchUserProfile(targetUserId, viewer?.id || null);
        if (!profile) {
            return res.status(404).json({ message: "用户不存在" });
        }
        return res.json({ user: profile });
    } catch (error) {
        next(error);
    }
});

router.get("/users/:id/threads", async (req, res, next) => {
    try {
        const targetUserId = String(req.params.id || "").trim();
        if (!targetUserId) {
            return res.status(400).json({ message: "缺少目标用户ID" });
        }

        const page = Math.max(1, Number(req.query.page || 1));
        const pageSize = Math.max(1, Math.min(20, Number(req.query.pageSize || 5)));
        const keyword = String(req.query.q || "").trim();
        const like = `%${keyword}%`;
        const offset = (page - 1) * pageSize;

        const whereClauses = ["author_id = ?", "status = 'published'"];
        const whereParams = [targetUserId];
        if (keyword) {
            whereClauses.push("(title LIKE ? OR summary LIKE ?)");
            whereParams.push(like, like);
        }
        const whereSql = whereClauses.join(" AND ");

        const [[countRow]] = await pool.query(
            `SELECT COUNT(*) AS total FROM threads WHERE ${whereSql}`,
            whereParams
        );
        const total = Number(countRow?.total || 0);
        const totalPages = Math.max(1, Math.ceil(total / pageSize));

        const [rows] = await pool.query(
            `
                 SELECT t.id, t.title, t.summary, t.tags, t.view_count, t.created_at, t.updated_at, t.published_at,
                       b.name AS board_name, m.title AS module_name,
                       (SELECT COUNT(*) FROM comments c WHERE c.thread_id = t.id) AS comment_count,
                       (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) AS like_count
                  FROM threads t
                   LEFT JOIN boards b ON b.id = t.board_id
                   LEFT JOIN modules m ON m.id = b.module_id
                 WHERE ${whereSql}
                 ORDER BY t.published_at DESC, t.created_at DESC
                 LIMIT ? OFFSET ?
            `,
            [...whereParams, pageSize, offset]
        );

        const data = rows.map((row) => {
            return {
                id: row.id,
                title: row.title,
                summary: row.summary,
                tags: parseThreadTags(row.tags),
                boardName: row.board_name,
                moduleName: row.module_name,
                viewCount: Number(row.view_count || 0),
                likeCount: Number(row.like_count || 0),
                commentCount: Number(row.comment_count || 0),
                createdAt: row.created_at,
                updatedAt: row.updated_at,
                publishedAt: row.published_at
            };
        });

        return res.json({
            data,
            pagination: {
                page,
                pageSize,
                total,
                totalPages
            },
            keyword
        });
    } catch (error) {
        next(error);
    }
});

export default router;
