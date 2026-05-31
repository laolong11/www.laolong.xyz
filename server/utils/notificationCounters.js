import pool from "../db/pool.js";

const COUNTER_CACHE_TTL_MS = 20 * 1000;
const counterCache = new Map();

function normalizeRow(row) {
    if (!row) {
        return {
            all: 0,
            unread: 0,
            read: 0,
            comment: 0,
            follow: 0,
            like: 0,
            appeal: 0,
            system: 0,
            unreadTotal: 0
        };
    }
    return {
        all: Number(row?.all_count || 0),
        unread: Number(row?.unread_count || 0),
        read: Number(row?.read_count || 0),
        comment: Number(row?.comment_count || 0),
        follow: Number(row?.follow_count || 0),
        like: Number(row?.like_count || 0),
        appeal: Number(row?.appeal_count || 0),
        system: Number(row?.system_count || 0),
        unreadTotal: Number(row?.unread_count || 0)
    };
}

export async function queryNotificationCounters(userId) {
    if (!userId) {
        return normalizeRow(null);
    }
    const [[row]] = await pool.query(
        `
        SELECT
            COUNT(*) AS all_count,
            SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread_count,
            SUM(CASE WHEN is_read = 1 THEN 1 ELSE 0 END) AS read_count,
            SUM(CASE WHEN type IN ('thread_commented', 'comment_replied') THEN 1 ELSE 0 END) AS comment_count,
            SUM(CASE WHEN type IN ('followed', 'follow_back') THEN 1 ELSE 0 END) AS follow_count,
            SUM(CASE WHEN type IN ('thread_liked', 'comment_liked', 'reply_liked') THEN 1 ELSE 0 END) AS like_count,
            SUM(CASE WHEN type IN ('appeal_submitted_admin') THEN 1 ELSE 0 END) AS appeal_count,
            SUM(CASE WHEN category = 'system' THEN 1 ELSE 0 END) AS system_count
        FROM notifications
        WHERE recipient_id = ?
        `,
        [userId]
    );
    return normalizeRow(row);
}

export function getCachedNotificationCounters(userId) {
    const entry = counterCache.get(userId);
    if (!entry) {
        return null;
    }
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
        counterCache.delete(userId);
        return null;
    }
    return entry.value;
}

export function setCachedNotificationCounters(userId, counters) {
    if (!userId || !counters) {
        return;
    }
    counterCache.set(userId, {
        value: counters,
        expiresAt: Date.now() + COUNTER_CACHE_TTL_MS
    });
}

export function invalidateNotificationCountersCache(userId) {
    counterCache.delete(userId);
}

export async function resolveNotificationCounters(userId) {
    const cached = getCachedNotificationCounters(userId);
    if (cached) {
        return cached;
    }
    const counters = await queryNotificationCounters(userId);
    setCachedNotificationCounters(userId, counters);
    return counters;
}
