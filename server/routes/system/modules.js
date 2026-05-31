import { Router } from "express";
import pool from "../../db/pool.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { isUserOnline } from "../../utils/online.js";

const router = Router();

router.get("/modules", async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            `
                SELECT m.id, m.title, m.description, m.sort_order, m.admin_id,
                       u.nickname, u.avatar_url, u.role, u.bio,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       COALESCE(ms.thread_count, 0) AS thread_count,
                       COALESCE(ms.view_total, 0) AS view_total,
                       COALESCE(ml.like_total, 0) AS like_total
                  FROM modules m
                  LEFT JOIN users u ON u.id = m.admin_id
                  LEFT JOIN role_prefixes rp ON rp.role = u.role
                  LEFT JOIN (
                      SELECT b.module_id,
                             COUNT(*) AS thread_count,
                             SUM(t.view_count) AS view_total
                        FROM threads t
                        JOIN boards b ON b.id = t.board_id
                       WHERE t.status = 'published'
                       GROUP BY b.module_id
                  ) ms ON ms.module_id = m.id
                  LEFT JOIN (
                      SELECT b.module_id,
                             COUNT(tl.id) AS like_total
                        FROM threads t
                        JOIN boards b ON b.id = t.board_id
                        JOIN thread_likes tl ON tl.thread_id = t.id
                       WHERE t.status = 'published'
                       GROUP BY b.module_id
                  ) ml ON ml.module_id = m.id
                 ORDER BY COALESCE(ms.view_total, 0) DESC, COALESCE(ms.thread_count, 0) DESC, COALESCE(ml.like_total, 0) DESC, m.sort_order ASC, m.created_at ASC
            `
        );
        const data = rows.map((row) => {
            const canUseModerator = Boolean(row.admin_id && row.role !== "admin");

            return {
                id: row.id,
                title: row.title,
                desc: row.description,
                sortOrder: row.sort_order,
                threadCount: Number(row.thread_count || 0),
                viewTotal: Number(row.view_total || 0),
                likeTotal: Number(row.like_total || 0),
                moderator: canUseModerator
                    ? {
                        id: row.admin_id,
                        role: row.role,
                        nickname: row.nickname,
                        avatarUrl: row.avatar_url || "img/head/default_head.png",
                        prefix: buildUserPrefix({
                            role: row.role,
                            rolePrefixLabel: row.role_prefix_label,
                            rolePrefixBgColor: row.role_prefix_bg,
                            rolePrefixTextColor: row.role_prefix_text,
                            boardName: row.title
                        }),
                        online: isUserOnline(row.admin_id),
                        signature: row.bio || ""
                    }
                    : null
            };
        });
        res.json({ data });
    } catch (error) {
        next(error);
    }
});

export default router;
