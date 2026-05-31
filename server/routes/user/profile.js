import { Router } from "express";
import pool from "../../db/pool.js";
import { authRequired } from "../../middlewares/auth.js";
import { buildUserPrefix } from "../../utils/prefix.js";

const router = Router();

const DEFAULT_APP_SETTINGS = {
    player: {
        type: "playlist",
        server: "netease",
        id: "2109920986",
        autoplay: false
    },
    mascot: {
        model: "banniang/live2d-widget-models/live2d-widget-model-koharu/assets/koharu.model.json"
    }
};

function normalizeAppSettings(input = {}) {
    const playerInput = input?.player && typeof input.player === "object" ? input.player : {};
    const mascotInput = input?.mascot && typeof input.mascot === "object" ? input.mascot : {};
    const type = String(playerInput.type || "").trim();
    const server = String(playerInput.server || "").trim();
    const id = String(playerInput.id || "").replace(/\D+/g, "").slice(0, 20);
    const model = String(mascotInput.model || "").trim();
    return {
        player: {
            type: ["song", "playlist", "album", "artist"].includes(type) ? type : DEFAULT_APP_SETTINGS.player.type,
            server: ["netease", "tencent"].includes(server) ? server : DEFAULT_APP_SETTINGS.player.server,
            id: id || DEFAULT_APP_SETTINGS.player.id,
            autoplay: Boolean(playerInput.autoplay)
        },
        mascot: {
            model: model || DEFAULT_APP_SETTINGS.mascot.model
        }
    };
}

function parseAppSettings(value) {
    if (!value) {
        return { ...DEFAULT_APP_SETTINGS };
    }
    try {
        const parsed = typeof value === "string" ? JSON.parse(value) : value;
        return normalizeAppSettings(parsed || {});
    } catch (error) {
        return { ...DEFAULT_APP_SETTINGS };
    }
}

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

router.get("/profile", authRequired, async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            `
                SELECT u.id, u.nickname, u.email, u.role, u.avatar_url, u.gender, u.region, u.bio, u.birth_date,
                       u.education_school, u.education_major, u.education_level, u.education_enroll_date,
                      u.show_gender, u.show_region, u.show_birth_date,
                      u.show_education_school, u.show_education_major, u.show_education_level, u.show_education_enroll_date,
                      u.app_settings_json,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       am.module_title AS author_module_title,
                       ab.board_name AS author_board_name,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id) AS following_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.followee_id = u.id) AS follower_count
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
            [req.user.id]
        );
        const user = rows[0];
        if (!user) {
            return res.status(404).json({ message: "用户不存在" });
        }
        return res.json({
            user: {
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
                gender: user.gender,
                region: user.region,
                bio: user.bio,
                birthDate: user.birth_date,
                education: {
                    school: user.education_school,
                    major: user.education_major,
                    level: user.education_level,
                    enrollDate: user.education_enroll_date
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
                appSettings: parseAppSettings(user.app_settings_json),
                followingCount: Number(user.following_count || 0),
                followerCount: Number(user.follower_count || 0)
            }
        });
    } catch (error) {
        next(error);
    }
});

router.put("/profile", authRequired, async (req, res, next) => {
    try {
        const body = req.body || {};
        const hasField = (key) => Object.prototype.hasOwnProperty.call(body, key);
        const educationInput = body.education && typeof body.education === "object" ? body.education : null;
        const profileVisibilityInput = body.profileVisibility && typeof body.profileVisibility === "object"
            ? body.profileVisibility
            : null;
        const appSettingsInput = body.appSettings && typeof body.appSettings === "object"
            ? body.appSettings
            : null;
        const hasEducationField = (key) => Boolean(educationInput) && Object.prototype.hasOwnProperty.call(educationInput, key);
        const hasVisibilityField = (key) => Boolean(profileVisibilityInput) && Object.prototype.hasOwnProperty.call(profileVisibilityInput, key);

        const normalizedNickname = hasField("nickname") ? String(body.nickname || "").trim() : null;
        if (hasField("nickname")) {
            if (!normalizedNickname) {
                return res.status(400).json({ message: "昵称不能为空" });
            }
            if (Array.from(normalizedNickname).length > 10) {
                return res.status(400).json({ message: "昵称不能超过10个字符" });
            }
        }

        const toDateOnly = (value) => {
            if (!value) {
                return null;
            }
            if (value instanceof Date) {
                return value.toISOString().slice(0, 10);
            }
            const text = String(value).trim();
            if (!text) {
                return null;
            }
            if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
                return text;
            }
            const parsed = new Date(text);
            if (Number.isNaN(parsed.getTime())) {
                return null;
            }
            return parsed.toISOString().slice(0, 10);
        };

        const toVisibilityFlag = (value) => {
            if (value === undefined || value === null) {
                return null;
            }
            return value ? 1 : 0;
        };

        const now = new Date();
        const updates = [];
        const params = [];

        if (hasField("nickname")) {
            updates.push("nickname = ?");
            params.push(normalizedNickname);
        }
        if (hasField("avatarUrl")) {
            updates.push("avatar_url = ?");
            params.push(body.avatarUrl ? String(body.avatarUrl).trim() : null);
        }
        if (hasField("gender")) {
            updates.push("gender = ?");
            params.push(body.gender ? String(body.gender).trim() : null);
        }
        if (hasField("region")) {
            updates.push("region = ?");
            params.push(body.region ? String(body.region).trim() : null);
        }
        if (hasField("bio")) {
            updates.push("bio = ?");
            params.push(body.bio ? String(body.bio).trim() : null);
        }
        if (hasField("birthDate")) {
            updates.push("birth_date = ?");
            params.push(toDateOnly(body.birthDate));
        }
        if (hasEducationField("school")) {
            updates.push("education_school = ?");
            params.push(educationInput.school ? String(educationInput.school).trim() : null);
        }
        if (hasEducationField("major")) {
            updates.push("education_major = ?");
            params.push(educationInput.major ? String(educationInput.major).trim() : null);
        }
        if (hasEducationField("level")) {
            updates.push("education_level = ?");
            params.push(educationInput.level ? String(educationInput.level).trim() : null);
        }
        if (hasEducationField("enrollDate")) {
            updates.push("education_enroll_date = ?");
            params.push(toDateOnly(educationInput.enrollDate));
        }
        if (hasVisibilityField("gender")) {
            updates.push("show_gender = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.gender));
        }
        if (hasVisibilityField("region")) {
            updates.push("show_region = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.region));
        }
        if (hasVisibilityField("birthDate")) {
            updates.push("show_birth_date = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.birthDate));
        }
        if (hasVisibilityField("school")) {
            updates.push("show_education_school = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.school));
        }
        if (hasVisibilityField("major")) {
            updates.push("show_education_major = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.major));
        }
        if (hasVisibilityField("level")) {
            updates.push("show_education_level = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.level));
        }
        if (hasVisibilityField("enrollDate")) {
            updates.push("show_education_enroll_date = ?");
            params.push(toVisibilityFlag(profileVisibilityInput.enrollDate));
        }
        if (appSettingsInput) {
            updates.push("app_settings_json = ?");
            params.push(JSON.stringify(normalizeAppSettings(appSettingsInput)));
        }

        updates.push("updated_at = ?");
        params.push(now);
        params.push(req.user.id);

        await pool.query(
            `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
            params
        );
        const [rows] = await pool.query(
            `
                SELECT u.id, u.nickname, u.email, u.role, u.avatar_url, u.gender, u.region, u.bio, u.birth_date,
                       u.education_school, u.education_major, u.education_level, u.education_enroll_date,
                      u.show_gender, u.show_region, u.show_birth_date,
                      u.show_education_school, u.show_education_major, u.show_education_level, u.show_education_enroll_date,
                      u.app_settings_json,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       am.module_title AS author_module_title,
                       ab.board_name AS author_board_name,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id) AS following_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.followee_id = u.id) AS follower_count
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
            [req.user.id]
        );
        const user = rows[0];
        return res.json({
            user: {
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
                gender: user.gender,
                region: user.region,
                bio: user.bio,
                birthDate: user.birth_date,
                education: {
                    school: user.education_school,
                    major: user.education_major,
                    level: user.education_level,
                    enrollDate: user.education_enroll_date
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
                appSettings: parseAppSettings(user.app_settings_json),
                followingCount: Number(user.following_count || 0),
                followerCount: Number(user.follower_count || 0)
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/profile/threads", authRequired, async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page || 1));
        const pageSize = Math.max(1, Math.min(20, Number(req.query.pageSize || 5)));
        const allowedStatuses = new Set(["published", "draft", "pending", "rejected", "trash"]);
        const statusFilter = allowedStatuses.has(String(req.query.status || ""))
            ? String(req.query.status)
            : null;
        const offset = (page - 1) * pageSize;

        const countSql = statusFilter
            ? "SELECT COUNT(*) AS count FROM threads WHERE author_id = ? AND status = ?"
            : "SELECT COUNT(*) AS count FROM threads WHERE author_id = ? AND status <> 'trash'";
        const countParams = statusFilter ? [req.user.id, statusFilter] : [req.user.id];
        const [[countRow]] = await pool.query(countSql, countParams);
        const total = Number(countRow?.count || 0);
        const totalPages = Math.max(1, Math.ceil(total / pageSize));

         const listSql = statusFilter
             ? `SELECT t.id, t.title, t.summary, t.status, t.tags, t.view_count, t.created_at, t.updated_at, t.published_at, t.deleted_at,
                 t.review_reject_reason,
                 b.name AS board_name, m.title AS module_name,
                 (SELECT COUNT(*) FROM comments c WHERE c.thread_id = t.id) AS comment_count,
                 (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) AS like_count
             FROM threads t
             LEFT JOIN boards b ON b.id = t.board_id
             LEFT JOIN modules m ON m.id = b.module_id
             WHERE t.author_id = ? AND t.status = ?
             ORDER BY t.created_at DESC LIMIT ? OFFSET ?`
             : `SELECT t.id, t.title, t.summary, t.status, t.tags, t.view_count, t.created_at, t.updated_at, t.published_at, t.deleted_at,
                 t.review_reject_reason,
                 b.name AS board_name, m.title AS module_name,
                 (SELECT COUNT(*) FROM comments c WHERE c.thread_id = t.id) AS comment_count,
                 (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) AS like_count
             FROM threads t
             LEFT JOIN boards b ON b.id = t.board_id
             LEFT JOIN modules m ON m.id = b.module_id
             WHERE t.author_id = ? AND t.status <> 'trash'
             ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
        const listParams = statusFilter
            ? [req.user.id, statusFilter, pageSize, offset]
            : [req.user.id, pageSize, offset];
        const [rows] = await pool.query(listSql, listParams);

        const data = rows.map((row) => {
            return {
                id: row.id,
                title: row.title,
                summary: row.summary,
                status: row.status,
                tags: parseThreadTags(row.tags),
                boardName: row.board_name,
                moduleName: row.module_name,
                viewCount: Number(row.view_count || 0),
                likeCount: Number(row.like_count || 0),
                commentCount: Number(row.comment_count || 0),
                createdAt: row.created_at,
                updatedAt: row.updated_at,
                publishedAt: row.published_at,
                deletedAt: row.deleted_at,
                reviewRejectReason: row.review_reject_reason || ""
            };
        });

        return res.json({
            data,
            pagination: {
                page,
                pageSize,
                total,
                totalPages
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get("/profile/follows", authRequired, async (req, res, next) => {
    try {
        const type = String(req.query.type || "following").trim();
        if (!["following", "followers"].includes(type)) {
            return res.status(400).json({ message: "参数 type 仅支持 following 或 followers" });
        }

        let sql = "";
        let params = [];

        if (type === "following") {
            sql = `
                SELECT u.id, u.nickname, u.email, u.role, u.avatar_url, u.bio,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                      am.module_title AS author_module_title,
                      ab.board_name AS author_board_name,
                       EXISTS(
                           SELECT 1 FROM user_follows ufm
                            WHERE ufm.follower_id = u.id
                              AND ufm.followee_id = ?
                       ) AS followed_by,
                       EXISTS(
                           SELECT 1 FROM user_follows ufx
                            WHERE ufx.follower_id = ?
                              AND ufx.followee_id = u.id
                       ) AS following,
                       uf.created_at AS followed_at
                  FROM user_follows uf
                  JOIN users u ON u.id = uf.followee_id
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
                 WHERE uf.follower_id = ?
                 ORDER BY (followed_by = 1) DESC, uf.created_at DESC
            `;
            params = [req.user.id, req.user.id, req.user.id];
        } else {
            sql = `
                SELECT u.id, u.nickname, u.email, u.role, u.avatar_url, u.bio,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                      am.module_title AS author_module_title,
                      ab.board_name AS author_board_name,
                       EXISTS(
                           SELECT 1 FROM user_follows ufm
                            WHERE ufm.follower_id = ?
                              AND ufm.followee_id = u.id
                       ) AS following,
                       1 AS followed_by,
                       uf.created_at AS followed_at
                  FROM user_follows uf
                  JOIN users u ON u.id = uf.follower_id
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
                 WHERE uf.followee_id = ?
                 ORDER BY (following = 0) DESC, uf.created_at DESC
            `;
            params = [req.user.id, req.user.id];
        }

        const [rows] = await pool.query(sql, params);
        const data = rows.map((row) => {
            const following = Boolean(row.following);
            const followedBy = Boolean(row.followed_by);
            let followState = "none";
            if (following && followedBy) {
                followState = "mutual";
            } else if (following) {
                followState = "following";
            } else if (followedBy) {
                followState = "followedBy";
            }

            return {
                id: row.id,
                nickname: row.nickname,
                email: row.email,
                avatarUrl: row.avatar_url || "img/head/default_head.png",
                bio: row.bio || "",
                prefix: buildUserPrefix({
                    role: row.role,
                    rolePrefixLabel: row.role_prefix_label,
                    rolePrefixBgColor: row.role_prefix_bg,
                    rolePrefixTextColor: row.role_prefix_text,
                    boardName: row.role === "sub_moderator" ? row.author_board_name : row.author_module_title
                }),
                followState,
                following,
                followedBy,
                followedAt: row.followed_at
            };
        });

        return res.json({ data, type });
    } catch (error) {
        next(error);
    }
});

export default router;
