import { Router } from "express";
import pool from "../../db/pool.js";
import { isUserOnline } from "../../utils/online.js";
import { buildUserPrefix } from "../../utils/prefix.js";

const router = Router();

function parseTags(value, rowId) {
    let tags = [];
    try {
        if (value) {
            if (typeof value === "object") {
                tags = value;
            } else if (typeof value === "string") {
                tags = JSON.parse(value);
            }
        }
    } catch (error) {
        console.error(`解析tags失败 (${rowId}):`, value, error.message);
        if (typeof value === "string") {
            tags = value.split(",").map((tag) => tag.trim()).filter(Boolean);
        }
    }
    return tags;
}

function getNoonBoundary(now) {
    const end = new Date(now);
    end.setMinutes(0, 0, 0);
    if (end.getHours() < 12) {
        end.setDate(end.getDate() - 1);
    }
    end.setHours(12);
    return end;
}

function getRangeWindow(rangeKey) {
    if (!rangeKey || rangeKey === "all") {
        return { start: null, end: null };
    }
    const end = getNoonBoundary(new Date());
    const start = new Date(end);
    if (rangeKey === "day") {
        start.setDate(start.getDate() - 1);
    } else if (rangeKey === "week") {
        const day = (start.getDay() + 6) % 7;
        start.setDate(start.getDate() - day);
        start.setHours(12, 0, 0, 0);
    } else if (rangeKey === "month") {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
    } else if (rangeKey === "year") {
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
    }
    return { start, end };
}

router.get("/threads/hot", async (req, res, next) => {
    try {
        const range = String(req.query.range || "all");
        const tag = String(req.query.tag || "").trim();
        const { start, end } = getRangeWindow(range);
        const whereClauses = ["t.status = 'published'"];
        const params = [];

        if (start && end) {
            whereClauses.push("t.created_at >= ? AND t.created_at < ?");
            params.push(start, end);
        }

        const baseSql = `
                 SELECT t.id, t.title, t.summary, t.author_id, t.author_email, t.tags, t.created_at, t.view_count, t.board_id,
                     u.nickname AS author_name, u.avatar_url, u.role,
                     rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                     b.name AS board_name,
                                         am.module_title AS author_module_title,
                                         ab.board_name AS author_board_name,
                                         m.title AS module_name,
                   (SELECT COUNT(*) FROM comments c WHERE c.thread_id = t.id) AS comment_count,
                   (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) AS like_count
            FROM threads t
            LEFT JOIN users u ON u.id = t.author_id
                 LEFT JOIN role_prefixes rp ON rp.role = u.role
                 LEFT JOIN boards b ON b.id = t.board_id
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
                                 LEFT JOIN modules m ON m.id = b.module_id
        `;

        const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
        const [rows] = await pool.query(`${baseSql} ${whereSql}`, params);

        const threads = rows.map((row) => {
            const tags = parseTags(row.tags, row.id);
            return {
                id: row.id,
                title: row.title,
                summary: row.summary,
                author: row.author_name || row.author_email,
                authorId: row.author_id,
                authorAvatar: row.avatar_url || "img/head/default_head.png",
                authorPrefix: buildUserPrefix({
                    role: row.role,
                    rolePrefixLabel: row.role_prefix_label,
                    rolePrefixBgColor: row.role_prefix_bg,
                    rolePrefixTextColor: row.role_prefix_text,
                    boardName: row.role === "sub_moderator" ? row.author_board_name : row.author_module_title
                }),
                authorOnline: isUserOnline(row.author_id),
                time: row.created_at,
                tags,
                boardId: row.board_id,
                boardName: row.board_name,
                moduleName: row.module_name,
                viewCount: Number(row.view_count || 0),
                likeCount: Number(row.like_count || 0),
                commentCount: Number(row.comment_count || 0)
            };
        });

        const tagStats = new Map();
        for (const thread of threads) {
            for (const threadTag of thread.tags) {
                if (!threadTag || threadTag === "全部") {
                    continue;
                }
                const current = tagStats.get(threadTag) || { count: 0, likeCount: 0, commentCount: 0 };
                current.count += 1;
                current.likeCount += thread.likeCount || 0;
                current.commentCount += thread.commentCount || 0;
                tagStats.set(threadTag, current);
            }
        }

        const topTags = Array.from(tagStats.entries())
            .sort((a, b) => {
                const countDiff = b[1].count - a[1].count;
                if (countDiff !== 0) return countDiff;
                const likeDiff = b[1].likeCount - a[1].likeCount;
                if (likeDiff !== 0) return likeDiff;
                const commentDiff = b[1].commentCount - a[1].commentCount;
                if (commentDiff !== 0) return commentDiff;
                return a[0].localeCompare(b[0]);
            })
            .slice(0, 5)
            .map(([name]) => name);

        const filteredThreads = tag
            ? threads.filter((thread) => thread.tags.includes(tag))
            : threads;

        const sortedThreads = [...filteredThreads].sort((a, b) => {
            const viewDiff = Number(b.viewCount || 0) - Number(a.viewCount || 0);
            if (viewDiff !== 0) return viewDiff;
            const likeDiff = Number(b.likeCount || 0) - Number(a.likeCount || 0);
            if (likeDiff !== 0) return likeDiff;
            const commentDiff = Number(b.commentCount || 0) - Number(a.commentCount || 0);
            if (commentDiff !== 0) return commentDiff;
            return new Date(b.time).getTime() - new Date(a.time).getTime();
        });

        res.json({ data: sortedThreads.slice(0, 5), tags: topTags });
    } catch (error) {
        next(error);
    }
});

function toSafeInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

router.get("/threads", async (req, res, next) => {
    try {
        const tag = req.query.tag;
        const boardId = String(req.query.boardId || "").trim();
        const keyword = String(req.query.q || "").trim();
        const authorId = String(req.query.authorId || "").trim();
        const page = toSafeInt(req.query.page, 1, 1, 500);
        const pageSize = toSafeInt(req.query.pageSize, 10, 1, 50);
        const offset = (page - 1) * pageSize;
        const baseSql = `
                 SELECT t.id, t.title, t.summary, t.author_id, t.author_email, t.tags, t.created_at, t.view_count, t.board_id,
                     u.nickname AS author_name, u.avatar_url, u.role,
                     rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                     b.name AS board_name,
                                         am.module_title AS author_module_title,
                                         ab.board_name AS author_board_name,
                                         m.title AS module_name,
                   (SELECT COUNT(*) FROM comments c WHERE c.thread_id = t.id) AS comment_count,
                   (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) AS like_count
            FROM threads t
            LEFT JOIN users u ON u.id = t.author_id
                 LEFT JOIN role_prefixes rp ON rp.role = u.role
                 LEFT JOIN boards b ON b.id = t.board_id
                                 LEFT JOIN (
                                        SELECT m2.admin_id, m2.title AS module_title
                                            FROM modules m2
                                 ) am ON am.admin_id = u.id
                                 LEFT JOIN (
                                        SELECT b2.admin_id, MIN(b2.name) AS board_name
                                            FROM boards b2
                                         GROUP BY b2.admin_id
                                 ) ab ON ab.admin_id = u.id
                                 LEFT JOIN modules m ON m.id = b.module_id
        `;
        const whereClauses = ["t.status = 'published'"];
        const params = [];

        if (tag && tag !== "全部") {
            whereClauses.push("JSON_CONTAINS(t.tags, JSON_QUOTE(?))");
            params.push(tag);
        }

        if (boardId) {
            whereClauses.push("t.board_id = ?");
            params.push(boardId);
        }

        if (authorId) {
            whereClauses.push("t.author_id = ?");
            params.push(authorId);
        }

        let searchParams = [];
        if (keyword) {
            whereClauses.push("(t.title LIKE ? OR t.summary LIKE ? OR b.name LIKE ? OR CAST(t.tags AS CHAR) LIKE ?)");
            const like = `%${keyword}%`;
            params.push(like, like, like, like);
            searchParams = [like, like, like, like];
        }

        const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
        const orderSql = keyword
            ? "ORDER BY CASE WHEN t.title LIKE ? THEN 1 WHEN t.summary LIKE ? THEN 2 WHEN b.name LIKE ? THEN 3 WHEN CAST(t.tags AS CHAR) LIKE ? THEN 4 ELSE 5 END, t.view_count DESC, t.created_at DESC"
            : "ORDER BY t.view_count DESC, t.created_at DESC";

        const usePagination = keyword || authorId || req.query.page || req.query.pageSize;
        let total = null;
        if (usePagination) {
            const countFromSql = keyword
                ? "FROM threads t LEFT JOIN boards b ON b.id = t.board_id"
                : "FROM threads t";
            const [[countRow]] = await pool.query(
                `SELECT COUNT(*) AS total ${countFromSql} ${whereSql}`,
                params
            );
            total = Number(countRow?.total || 0);
        }

        const queryParams = keyword
            ? [...params, ...searchParams, pageSize, offset]
            : usePagination
                ? [...params, pageSize, offset]
                : [...params];

        const [rows] = keyword
            ? await pool.query(
                `${baseSql} ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
                queryParams
            )
            : usePagination
                ? await pool.query(`${baseSql} ${whereSql} ${orderSql} LIMIT ? OFFSET ?`, queryParams)
                : await pool.query(`${baseSql} ${whereSql} ${orderSql}`, queryParams);

        const data = rows.map((row) => {
            const tags = parseTags(row.tags, row.id);
            return {
                id: row.id,
                title: row.title,
                summary: row.summary,
                author: row.author_name || row.author_email,
                authorId: row.author_id,
                authorAvatar: row.avatar_url || "img/head/default_head.png",
                authorPrefix: buildUserPrefix({
                    role: row.role,
                    rolePrefixLabel: row.role_prefix_label,
                    rolePrefixBgColor: row.role_prefix_bg,
                    rolePrefixTextColor: row.role_prefix_text,
                    boardName: row.role === "sub_moderator" ? row.author_board_name : row.author_module_title
                }),
                authorOnline: isUserOnline(row.author_id),
                time: row.created_at,
                tags,
                boardId: row.board_id,
                boardName: row.board_name,
                moduleName: row.module_name,
                viewCount: Number(row.view_count || 0),
                likeCount: Number(row.like_count || 0),
                commentCount: Number(row.comment_count || 0)
            };
        });
        if (usePagination) {
            return res.json({
                data,
                page,
                pageSize,
                total
            });
        }
        return res.json({ data });
    } catch (error) {
        next(error);
    }
});

export default router;
