import pool from "../db/pool.js";
import { deleteOssImagesByUrls, extractImageUrlsFromHtml } from "./ossCleanup.js";

export async function deleteThreadById(threadId) {
    const [threadRows] = await pool.query(
        "SELECT id, author_id, content FROM threads WHERE id = ? LIMIT 1",
        [threadId]
    );
    const thread = threadRows[0] || null;
    const threadImageUrls = extractImageUrlsFromHtml(thread?.content || "");

    const [commentRows] = await pool.query(
        "SELECT id FROM comments WHERE thread_id = ?",
        [threadId]
    );
    const commentIds = commentRows.map((row) => row.id);

    const [replyRows] = await pool.query(
        "SELECT id FROM comment_replies WHERE thread_id = ?",
        [threadId]
    );
    const replyIds = replyRows.map((row) => row.id);

    if (replyIds.length > 0) {
        await pool.query("DELETE FROM reply_likes WHERE reply_id IN (?)", [replyIds]);
        await pool.query("DELETE FROM comment_replies WHERE id IN (?)", [replyIds]);
    }

    if (commentIds.length > 0) {
        await pool.query("DELETE FROM comment_likes WHERE comment_id IN (?)", [commentIds]);
        await pool.query("DELETE FROM comments WHERE id IN (?)", [commentIds]);
    }

    await pool.query("DELETE FROM thread_likes WHERE thread_id = ?", [threadId]);
    await pool.query("DELETE FROM thread_views WHERE thread_id = ?", [threadId]);
    await pool.query("DELETE FROM threads WHERE id = ?", [threadId]);

    if (thread && thread.author_id) {
        await deleteOssImagesByUrls(threadImageUrls, thread.author_id);
    }
}

export async function cleanupExpiredTrash(days = 30) {
    const [rows] = await pool.query(
        "SELECT id FROM threads WHERE status = 'trash' AND deleted_at IS NOT NULL AND deleted_at < DATE_SUB(NOW(), INTERVAL ? DAY)",
        [days]
    );
    for (const row of rows) {
        await deleteThreadById(row.id);
    }
    return rows.length;
}
