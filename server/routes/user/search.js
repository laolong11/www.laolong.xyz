import { Router } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import pool from "../../db/pool.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { isUserOnline } from "../../utils/online.js";

dotenv.config();

const router = Router();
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

function toSafeInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

router.get("/users/search", async (req, res, next) => {
    try {
        const keyword = String(req.query.q || "").trim();
        const viewer = getUserFromRequest(req);
        const viewerId = viewer?.id || null;
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 10, 1, 50);
        const offset = (page - 1) * pageSize;

        if (!keyword) {
            return res.json({ data: [], page, pageSize, total: 0 });
        }

        const like = `%${keyword}%`;
        const [[countRow]] = await pool.query(
            "SELECT COUNT(*) AS total FROM users WHERE nickname LIKE ?",
            [like]
        );
        const total = Number(countRow?.total || 0);

        const followSql = viewerId
            ? `
                       EXISTS(
                           SELECT 1 FROM user_follows uf
                            WHERE uf.follower_id = ?
                              AND uf.followee_id = u.id
                       ) AS following,
                       EXISTS(
                           SELECT 1 FROM user_follows uf
                            WHERE uf.follower_id = u.id
                              AND uf.followee_id = ?
                       ) AS followed_by,
              `
            : `
                       FALSE AS following,
                       FALSE AS followed_by,
              `;

        const queryParams = viewerId
            ? [viewerId, viewerId, like, pageSize, offset]
            : [like, pageSize, offset];

        const [rows] = await pool.query(
            `
                SELECT u.id, u.nickname, u.avatar_url, u.bio, u.role,
                       ${followSql}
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
                 WHERE u.nickname LIKE ?
                 ORDER BY u.nickname ASC
                 LIMIT ? OFFSET ?
            `,
            queryParams
        );

        const data = rows.map((row) => ({
            followState: resolveFollowState(Boolean(row.following), Boolean(row.followed_by)),
            following: Boolean(row.following),
            followedBy: Boolean(row.followed_by),
            id: row.id,
            nickname: row.nickname,
            avatarUrl: row.avatar_url || "img/head/default_head.png",
            bio: row.bio || "",
            prefix: buildUserPrefix({
                role: row.role,
                rolePrefixLabel: row.role_prefix_label,
                rolePrefixBgColor: row.role_prefix_bg,
                rolePrefixTextColor: row.role_prefix_text,
                boardName: row.role === "sub_moderator" ? row.author_board_name : row.author_module_title
            }),
            online: isUserOnline(row.id)
        }));

        return res.json({ data, page, pageSize, total });
    } catch (error) {
        next(error);
    }
});

export default router;
