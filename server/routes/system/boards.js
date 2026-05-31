import { Router } from "express";
import pool from "../../db/pool.js";
import { buildUserPrefix } from "../../utils/prefix.js";
import { isUserOnline } from "../../utils/online.js";

const router = Router();

function getNoonBoundary(now) {
    const end = new Date(now);
    end.setMinutes(0, 0, 0);
    if (end.getHours() < 12) {
        end.setDate(end.getDate() - 1);
    }
    end.setHours(12);
    return end;
}

function getDayWindow() {
    const end = getNoonBoundary(new Date());
    const start = new Date(end);
    start.setDate(start.getDate() - 1);
    return { start, end };
}

router.get("/boards", async (req, res, next) => {
    try {
        const { start, end } = getDayWindow();
        const moduleId = String(req.query.moduleId || "").trim();
        const boardId = String(req.query.boardId || "").trim();
        const keyword = String(req.query.keyword || "").trim();
        const pageRaw = Number.parseInt(String(req.query.page || ""), 10);
        const pageSizeRaw = Number.parseInt(String(req.query.pageSize || ""), 10);
        const pagedFlag = String(req.query.paged || "").trim() === "1";
        const shouldPage = pagedFlag || Number.isFinite(pageRaw) || Number.isFinite(pageSizeRaw);
        const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
        const pageSize = Number.isFinite(pageSizeRaw) && pageSizeRaw > 0
            ? Math.min(pageSizeRaw, 200)
            : 20;

        const whereClauses = [];
        const whereParams = [];

        if (moduleId) {
            whereClauses.push("b.module_id = ?");
            whereParams.push(moduleId);
        }
        if (boardId) {
            whereClauses.push("b.id = ?");
            whereParams.push(boardId);
        }
        if (keyword) {
            whereClauses.push("(b.name LIKE ? OR b.description LIKE ?)");
            const likeKeyword = `%${keyword}%`;
            whereParams.push(likeKeyword, likeKeyword);
        }

        const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";

        let total = 0;
        if (shouldPage) {
            const [countRows] = await pool.query(
                `
                    SELECT COUNT(*) AS total
                      FROM boards b
                      ${whereSql}
                `,
                whereParams
            );
            total = Number(countRows?.[0]?.total || 0);
        }

        const limitSql = shouldPage ? "LIMIT ? OFFSET ?" : "";
        const params = [start, end, start, end, ...whereParams];
        if (shouldPage) {
            params.push(pageSize, (page - 1) * pageSize);
        }

        const [rows] = await pool.query(
            `
                 SELECT b.id, b.name, b.description, b.admin_id, b.module_id,
                       m.title AS module_title,
                       u.nickname, u.avatar_url, u.role, u.bio,
                       rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                       b.name AS board_name,
                       COALESCE(bt.total_thread_count, 0) AS total_thread_count,
                       COALESCE(bs.thread_count, 0) AS thread_count,
                       COALESCE(bs.view_total, 0) AS view_total,
                       COALESCE(bl.like_total, 0) AS like_total
                  FROM boards b
                   LEFT JOIN modules m ON m.id = b.module_id
                  LEFT JOIN users u ON u.id = b.admin_id
                  LEFT JOIN role_prefixes rp ON rp.role = u.role
                  LEFT JOIN (
                      SELECT board_id, COUNT(*) AS thread_count, SUM(view_count) AS view_total
                        FROM threads
                       WHERE status = 'published' AND created_at >= ? AND created_at < ?
                       GROUP BY board_id
                  ) bs ON bs.board_id = b.id
                  LEFT JOIN (
                      SELECT board_id, COUNT(*) AS total_thread_count
                        FROM threads
                       WHERE status = 'published'
                       GROUP BY board_id
                  ) bt ON bt.board_id = b.id
                  LEFT JOIN (
                      SELECT t.board_id, COUNT(tl.id) AS like_total
                        FROM threads t
                        JOIN thread_likes tl ON tl.thread_id = t.id
                       WHERE t.status = 'published' AND t.created_at >= ? AND t.created_at < ?
                       GROUP BY t.board_id
                  ) bl ON bl.board_id = b.id
                  ${whereSql}
                 ORDER BY COALESCE(bs.view_total, 0) DESC, COALESCE(bs.thread_count, 0) DESC, COALESCE(bl.like_total, 0) DESC, b.created_at ASC
                  ${limitSql}
            `,
            params
        );

        const data = rows.map((row) => ({
            id: row.id,
            name: row.name,
            description: row.description,
            moduleId: row.module_id,
            moduleTitle: row.module_title,
            threadCount: Number(row.total_thread_count || 0),
            hotThreadCount: Number(row.thread_count || 0),
            viewTotal: Number(row.view_total || 0),
            likeTotal: Number(row.like_total || 0),
            adminId: row.admin_id,
            moderator: row.admin_id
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
                        boardName: row.role === "sub_moderator" ? row.board_name : row.module_title
                    }),
                    online: isUserOnline(row.admin_id),
                    signature: row.bio || ""
                }
                : null
        }));

        if (shouldPage) {
            res.json({
                data,
                total,
                page,
                pageSize
            });
            return;
        }

        res.json({ data });
    } catch (error) {
        next(error);
    }
});

export default router;
