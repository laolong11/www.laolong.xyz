import pool from "./pool.js";
import { generateUniqueThreadId, generateUniqueUserId } from "../utils/idGenerator.js";

const schemaStatements = [
    `CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(36) PRIMARY KEY,
        nickname VARCHAR(60) NOT NULL,
        email VARCHAR(120) NOT NULL UNIQUE,
        password VARCHAR(120) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'user',
        avatar_url VARCHAR(255) NOT NULL DEFAULT 'img/head/default_head.png',
        gender VARCHAR(10) NULL,
        region VARCHAR(60) NULL,
        bio VARCHAR(255) NULL,
        birth_date DATE NULL,
        education_school VARCHAR(80) NULL,
        education_major VARCHAR(80) NULL,
        education_level VARCHAR(40) NULL,
        education_enroll_date DATE NULL,
        show_gender TINYINT(1) NOT NULL DEFAULT 1,
        show_region TINYINT(1) NOT NULL DEFAULT 1,
        show_birth_date TINYINT(1) NOT NULL DEFAULT 1,
        show_education_school TINYINT(1) NOT NULL DEFAULT 1,
        show_education_major TINYINT(1) NOT NULL DEFAULT 1,
        show_education_level TINYINT(1) NOT NULL DEFAULT 1,
        show_education_enroll_date TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS role_prefixes (
        role VARCHAR(20) PRIMARY KEY,
        label VARCHAR(60) NULL,
        bg_color VARCHAR(20) NULL,
        text_color VARCHAR(20) NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS boards (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(6) NOT NULL,
        description VARCHAR(255) NOT NULL,
        admin_id VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        UNIQUE KEY uniq_board_admin (admin_id)
    )`,
    `CREATE TABLE IF NOT EXISTS threads (
        id VARCHAR(36) PRIMARY KEY,
        title VARCHAR(50) NOT NULL,
        summary VARCHAR(100) NOT NULL,
        content LONGTEXT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'published',
        review_reject_reason VARCHAR(200) NULL,
        reviewed_at DATETIME NULL,
        reviewed_by VARCHAR(36) NULL,
        published_at DATETIME NULL,
        deleted_at DATETIME NULL,
        author_id VARCHAR(36) NOT NULL,
        author_email VARCHAR(120) NOT NULL,
        tags JSON NOT NULL,
        view_count INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS thread_views (
        id VARCHAR(36) PRIMARY KEY,
        thread_id VARCHAR(36) NOT NULL,
        viewer_type VARCHAR(10) NOT NULL,
        viewer_id VARCHAR(64) NOT NULL,
        day_key VARCHAR(8) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uniq_thread_view (thread_id, viewer_type, viewer_id, day_key),
        INDEX idx_thread_view_thread (thread_id)
    )`,
    `CREATE TABLE IF NOT EXISTS modules (
        id VARCHAR(36) PRIMARY KEY,
        title VARCHAR(6) NOT NULL,
        description VARCHAR(255) NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS thread_tags (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(40) NOT NULL UNIQUE,
        sort_order INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS announcements (
        id VARCHAR(36) PRIMARY KEY,
        content VARCHAR(255) NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS comments (
        id VARCHAR(36) PRIMARY KEY,
        thread_id VARCHAR(36) NOT NULL,
        author_id VARCHAR(36) NOT NULL,
        author_name VARCHAR(60) NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME NOT NULL,
        INDEX idx_comments_thread (thread_id)
    )`,
    `CREATE TABLE IF NOT EXISTS comment_replies (
        id VARCHAR(36) PRIMARY KEY,
        thread_id VARCHAR(36) NOT NULL,
        comment_id VARCHAR(36) NOT NULL,
        author_id VARCHAR(36) NOT NULL,
        author_name VARCHAR(60) NOT NULL,
        reply_to_name VARCHAR(60) NULL,
        content TEXT NOT NULL,
        created_at DATETIME NOT NULL,
        INDEX idx_replies_thread (thread_id),
        INDEX idx_replies_comment (comment_id)
    )`,
    `CREATE TABLE IF NOT EXISTS comment_likes (
        id VARCHAR(36) PRIMARY KEY,
        comment_id VARCHAR(36) NOT NULL,
        user_id VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uniq_comment_like (comment_id, user_id),
        INDEX idx_comment_like_comment (comment_id)
    )`,
    `CREATE TABLE IF NOT EXISTS reply_likes (
        id VARCHAR(36) PRIMARY KEY,
        reply_id VARCHAR(36) NOT NULL,
        user_id VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uniq_reply_like (reply_id, user_id),
        INDEX idx_reply_like_reply (reply_id)
    )`,
    `CREATE TABLE IF NOT EXISTS thread_likes (
        id VARCHAR(36) PRIMARY KEY,
        thread_id VARCHAR(36) NOT NULL,
        user_id VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uniq_thread_like (thread_id, user_id),
        INDEX idx_thread_like_thread (thread_id)
    )`,
    `CREATE TABLE IF NOT EXISTS user_follows (
        id VARCHAR(36) PRIMARY KEY,
        follower_id VARCHAR(36) NOT NULL,
        followee_id VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uniq_user_follow (follower_id, followee_id),
        INDEX idx_user_follow_followee (followee_id)
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(36) PRIMARY KEY,
        recipient_id VARCHAR(36) NOT NULL,
        actor_id VARCHAR(36) NULL,
        type VARCHAR(40) NOT NULL,
        category VARCHAR(20) NOT NULL DEFAULT 'system',
        title VARCHAR(120) NOT NULL,
        content VARCHAR(255) NOT NULL,
        target_type VARCHAR(20) NULL,
        target_id VARCHAR(36) NULL,
        extra_json JSON NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        read_at DATETIME NULL,
        INDEX idx_notification_recipient_created (recipient_id, created_at),
        INDEX idx_notification_recipient_read (recipient_id, is_read)
    )`,
    `CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR(36) PRIMARY KEY,
        sender_id VARCHAR(36) NOT NULL,
        receiver_id VARCHAR(36) NOT NULL,
        content VARCHAR(500) NOT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        read_at DATETIME NULL,
        INDEX idx_chat_sender_receiver_time (sender_id, receiver_id, created_at),
        INDEX idx_chat_receiver_read (receiver_id, is_read)
    )`,
    `CREATE TABLE IF NOT EXISTS chat_session_pins (
        user_id VARCHAR(36) NOT NULL,
        peer_id VARCHAR(36) NOT NULL,
        is_pinned TINYINT(1) NOT NULL DEFAULT 0,
        updated_at DATETIME NOT NULL,
        PRIMARY KEY (user_id, peer_id),
        INDEX idx_chat_pins_user_updated (user_id, updated_at)
    )`,
    `CREATE TABLE IF NOT EXISTS chat_session_clears (
        user_id VARCHAR(36) NOT NULL,
        peer_id VARCHAR(36) NOT NULL,
        cleared_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        PRIMARY KEY (user_id, peer_id),
        INDEX idx_chat_clears_user_updated (user_id, updated_at)
    )`,
    `CREATE TABLE IF NOT EXISTS user_punishments (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        type VARCHAR(20) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        starts_at DATETIME NOT NULL,
        ends_at DATETIME NULL,
        ended_at DATETIME NULL,
        created_by VARCHAR(36) NOT NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        appeal_status VARCHAR(20) NOT NULL DEFAULT 'none',
        appeal_reason VARCHAR(200) NULL,
        appeal_review_reason VARCHAR(200) NULL,
        appeal_evidence_json JSON NULL,
        appeal_created_at DATETIME NULL,
        appeal_updated_at DATETIME NULL,
        INDEX idx_punishment_user_type_status (user_id, type, status),
        INDEX idx_punishment_status_ends (status, ends_at)
    )`,
    `CREATE TABLE IF NOT EXISTS email_codes (
        email VARCHAR(120) PRIMARY KEY,
        code VARCHAR(10) NOT NULL,
        expires_at BIGINT NOT NULL,
        created_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS captcha_codes (
        id VARCHAR(36) PRIMARY KEY,
        code VARCHAR(10) NOT NULL,
        expires_at BIGINT NOT NULL,
        created_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS daily_sequences (
        day_key VARCHAR(8) PRIMARY KEY,
        seq INT NOT NULL
    )`
];

export async function initDatabase() {
    for (const statement of schemaStatements) {
        await pool.query(statement);
    }

    await addColumnIfMissing("users", "avatar_url", "VARCHAR(255) NOT NULL DEFAULT 'img/head/default_head.png'");
    await addColumnIfMissing("users", "gender", "VARCHAR(10) NULL");
    await addColumnIfMissing("users", "region", "VARCHAR(60) NULL");
    await addColumnIfMissing("users", "bio", "VARCHAR(255) NULL");
    await addColumnIfMissing("users", "birth_date", "DATE NULL");
    await addColumnIfMissing("users", "education_school", "VARCHAR(80) NULL");
    await addColumnIfMissing("users", "education_major", "VARCHAR(80) NULL");
    await addColumnIfMissing("users", "education_level", "VARCHAR(40) NULL");
    await addColumnIfMissing("users", "education_enroll_date", "DATE NULL");
    await addColumnIfMissing("users", "show_gender", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_region", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_birth_date", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_education_school", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_education_major", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_education_level", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "show_education_enroll_date", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfMissing("users", "app_settings_json", "JSON NULL");
    await addColumnIfMissing("user_punishments", "appeal_status", "VARCHAR(20) NOT NULL DEFAULT 'none'");
    await addColumnIfMissing("user_punishments", "appeal_reason", "VARCHAR(200) NULL");
    await addColumnIfMissing("user_punishments", "appeal_review_reason", "VARCHAR(200) NULL");
    await addColumnIfMissing("user_punishments", "appeal_evidence_json", "JSON NULL");
    await addColumnIfMissing("user_punishments", "appeal_created_at", "DATETIME NULL");
    await addColumnIfMissing("user_punishments", "appeal_updated_at", "DATETIME NULL");
    await addColumnIfMissing("user_punishments", "ended_at", "DATETIME NULL");
    await addColumnIfMissing("threads", "content", "LONGTEXT NULL");
    await addColumnIfMissing("threads", "status", "VARCHAR(20) NOT NULL DEFAULT 'published'");
    await addColumnIfMissing("threads", "review_reject_reason", "VARCHAR(200) NULL");
    await addColumnIfMissing("threads", "reviewed_at", "DATETIME NULL");
    await addColumnIfMissing("threads", "reviewed_by", "VARCHAR(36) NULL");
    await addColumnIfMissing("threads", "published_at", "DATETIME NULL");
    await addColumnIfMissing("threads", "deleted_at", "DATETIME NULL");
    await addColumnIfMissing("threads", "view_count", "INT NOT NULL DEFAULT 0");
    await addColumnIfMissing("comment_replies", "reply_to_name", "VARCHAR(60) NULL");
    await addColumnIfMissing("modules", "admin_id", "VARCHAR(36) NULL");
    await addColumnIfMissing("boards", "module_id", "VARCHAR(36) NULL");
    await addColumnIfMissing("threads", "board_id", "VARCHAR(36) NULL");
    await pool.query(
        "UPDATE threads SET title = LEFT(title, 50), summary = LEFT(summary, 100) WHERE CHAR_LENGTH(title) > 50 OR CHAR_LENGTH(summary) > 100"
    );
    await pool.query("UPDATE modules SET title = LEFT(title, 6) WHERE CHAR_LENGTH(title) > 6");
    await pool.query("UPDATE boards SET name = LEFT(name, 6) WHERE CHAR_LENGTH(name) > 6");
    await ensureColumnDefinition("threads", "title", "varchar(50)", "NO");
    await ensureColumnDefinition("threads", "summary", "varchar(100)", "NO");
    await ensureColumnDefinition("modules", "title", "varchar(6)", "NO");
    await ensureColumnDefinition("boards", "name", "varchar(6)", "NO");
    await ensureColumnDefinition("threads", "id", "varchar(36)", "NO");
    await ensureColumnDefinition("thread_views", "thread_id", "varchar(36)", "NO");
    await ensureColumnDefinition("comments", "thread_id", "varchar(36)", "NO");
    await ensureColumnDefinition("comment_replies", "thread_id", "varchar(36)", "NO");
    await ensureColumnDefinition("thread_likes", "thread_id", "varchar(36)", "NO");
    await ensureColumnDefinition("captcha_codes", "id", "varchar(36)", "NO");
    await pool.query(
        "UPDATE modules m JOIN users u ON u.id = m.admin_id SET m.admin_id = NULL WHERE u.role = 'admin'"
    );
    await pool.query(
        `UPDATE modules m
           JOIN modules m2
             ON m.admin_id = m2.admin_id
            AND m.id <> m2.id
            AND (
                m2.sort_order < m.sort_order
                OR (m2.sort_order = m.sort_order AND m2.created_at < m.created_at)
                OR (m2.sort_order = m.sort_order AND m2.created_at = m.created_at AND m2.id < m.id)
            )
         SET m.admin_id = NULL
         WHERE m.admin_id IS NOT NULL`
    );
        await migrateLegacyEntityIds();
    await addUniqueIndexIfMissing("modules", "uniq_module_admin", "admin_id");
    await pool.query(
        "UPDATE users SET role = 'sub_moderator' WHERE role = 'user' AND id IN (SELECT admin_id FROM boards WHERE admin_id IS NOT NULL)"
    );
    await pool.query("DELETE FROM thread_tags WHERE name = '全部'");
    await cleanupOrphanRowsForForeignKeys();
    await ensureForeignKeys();
    await ensureRolePrefix("admin", "管理员", "#f6c343", "#1b2a3a");
    await ensureRolePrefix("moderator", "版主", "#2f6fe4", "#ffffff");
    await ensureRolePrefix("sub_moderator", "小版主", "#f59e0b", "#1f2937");
}

async function addColumnIfMissing(tableName, columnName, columnDefinition) {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
        [tableName, columnName]
    );
    if (Number(rows[0]?.count || 0) === 0) {
        await pool.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
    }
}

async function addUniqueIndexIfMissing(tableName, indexName, columnName) {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS count FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?",
        [tableName, indexName]
    );
    if (Number(rows[0]?.count || 0) === 0) {
        await pool.query(`ALTER TABLE ${tableName} ADD UNIQUE INDEX ${indexName} (${columnName})`);
    }
}

async function ensureColumnDefinition(tableName, columnName, desiredType, desiredNullable) {
    const [rows] = await pool.query(
        "SELECT COLUMN_TYPE, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
        [tableName, columnName]
    );
    const column = rows[0];
    if (!column) {
        return;
    }
    const typeMatches = String(column.COLUMN_TYPE || "").toLowerCase() === desiredType;
    const nullableMatches = String(column.IS_NULLABLE || "").toUpperCase() === desiredNullable;
    if (!typeMatches || !nullableMatches) {
        await pool.query(`ALTER TABLE ${tableName} MODIFY COLUMN ${columnName} ${desiredType.toUpperCase()} NOT NULL`);
    }
}

async function ensureRolePrefix(role, label, bgColor, textColor) {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS count FROM role_prefixes WHERE role = ?",
        [role]
    );
    if (Number(rows[0]?.count || 0) === 0) {
        const now = new Date();
        await pool.query(
            "INSERT INTO role_prefixes (role, label, bg_color, text_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            [role, label, bgColor, textColor, now, now]
        );
    }
}

async function cleanupOrphanRowsForForeignKeys() {
    await pool.query("UPDATE modules m LEFT JOIN users u ON u.id = m.admin_id SET m.admin_id = NULL WHERE m.admin_id IS NOT NULL AND u.id IS NULL");
    await pool.query("UPDATE boards b LEFT JOIN modules m ON m.id = b.module_id SET b.module_id = NULL WHERE b.module_id IS NOT NULL AND m.id IS NULL");
    await pool.query("UPDATE threads t LEFT JOIN boards b ON b.id = t.board_id SET t.board_id = NULL WHERE t.board_id IS NOT NULL AND b.id IS NULL");
    await pool.query("UPDATE notifications n LEFT JOIN users u ON u.id = n.actor_id SET n.actor_id = NULL WHERE n.actor_id IS NOT NULL AND u.id IS NULL");

    await pool.query("DELETE b FROM boards b LEFT JOIN users u ON u.id = b.admin_id WHERE u.id IS NULL");
    await pool.query("DELETE t FROM threads t LEFT JOIN users u ON u.id = t.author_id WHERE u.id IS NULL");

    await pool.query("DELETE tv FROM thread_views tv LEFT JOIN threads t ON t.id = tv.thread_id WHERE t.id IS NULL");
    await pool.query("DELETE c FROM comments c LEFT JOIN threads t ON t.id = c.thread_id WHERE t.id IS NULL");
    await pool.query("DELETE c FROM comments c LEFT JOIN users u ON u.id = c.author_id WHERE u.id IS NULL");

    await pool.query("DELETE cr FROM comment_replies cr LEFT JOIN threads t ON t.id = cr.thread_id WHERE t.id IS NULL");
    await pool.query("DELETE cr FROM comment_replies cr LEFT JOIN comments c ON c.id = cr.comment_id WHERE c.id IS NULL");
    await pool.query("DELETE cr FROM comment_replies cr LEFT JOIN users u ON u.id = cr.author_id WHERE u.id IS NULL");

    await pool.query("DELETE cl FROM comment_likes cl LEFT JOIN comments c ON c.id = cl.comment_id WHERE c.id IS NULL");
    await pool.query("DELETE cl FROM comment_likes cl LEFT JOIN users u ON u.id = cl.user_id WHERE u.id IS NULL");
    await pool.query("DELETE rl FROM reply_likes rl LEFT JOIN comment_replies cr ON cr.id = rl.reply_id WHERE cr.id IS NULL");
    await pool.query("DELETE rl FROM reply_likes rl LEFT JOIN users u ON u.id = rl.user_id WHERE u.id IS NULL");
    await pool.query("DELETE tl FROM thread_likes tl LEFT JOIN threads t ON t.id = tl.thread_id WHERE t.id IS NULL");
    await pool.query("DELETE tl FROM thread_likes tl LEFT JOIN users u ON u.id = tl.user_id WHERE u.id IS NULL");

    await pool.query("DELETE uf FROM user_follows uf LEFT JOIN users u1 ON u1.id = uf.follower_id LEFT JOIN users u2 ON u2.id = uf.followee_id WHERE u1.id IS NULL OR u2.id IS NULL");
    await pool.query("DELETE n FROM notifications n LEFT JOIN users u ON u.id = n.recipient_id WHERE u.id IS NULL");

    await pool.query("DELETE cm FROM chat_messages cm LEFT JOIN users us ON us.id = cm.sender_id LEFT JOIN users ur ON ur.id = cm.receiver_id WHERE us.id IS NULL OR ur.id IS NULL");
    await pool.query("DELETE cp FROM chat_session_pins cp LEFT JOIN users u1 ON u1.id = cp.user_id LEFT JOIN users u2 ON u2.id = cp.peer_id WHERE u1.id IS NULL OR u2.id IS NULL");
    await pool.query("DELETE cc FROM chat_session_clears cc LEFT JOIN users u1 ON u1.id = cc.user_id LEFT JOIN users u2 ON u2.id = cc.peer_id WHERE u1.id IS NULL OR u2.id IS NULL");

    await pool.query("DELETE up FROM user_punishments up LEFT JOIN users u1 ON u1.id = up.user_id LEFT JOIN users u2 ON u2.id = up.created_by WHERE u1.id IS NULL OR u2.id IS NULL");
}

async function ensureForeignKeys() {
    await addForeignKeyIfMissing("boards", "fk_boards_admin", "admin_id", "users", "id", "RESTRICT", "CASCADE");
    await addForeignKeyIfMissing("boards", "fk_boards_module", "module_id", "modules", "id", "SET NULL", "CASCADE");
    await addForeignKeyIfMissing("modules", "fk_modules_admin", "admin_id", "users", "id", "SET NULL", "CASCADE");

    await addForeignKeyIfMissing("threads", "fk_threads_author", "author_id", "users", "id", "RESTRICT", "CASCADE");
    await addForeignKeyIfMissing("threads", "fk_threads_board", "board_id", "boards", "id", "SET NULL", "CASCADE");
    await addForeignKeyIfMissing("thread_views", "fk_thread_views_thread", "thread_id", "threads", "id", "CASCADE", "CASCADE");

    await addForeignKeyIfMissing("comments", "fk_comments_thread", "thread_id", "threads", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("comments", "fk_comments_author", "author_id", "users", "id", "RESTRICT", "CASCADE");
    await addForeignKeyIfMissing("comment_replies", "fk_replies_thread", "thread_id", "threads", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("comment_replies", "fk_replies_comment", "comment_id", "comments", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("comment_replies", "fk_replies_author", "author_id", "users", "id", "RESTRICT", "CASCADE");

    await addForeignKeyIfMissing("thread_likes", "fk_thread_likes_thread", "thread_id", "threads", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("thread_likes", "fk_thread_likes_user", "user_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("comment_likes", "fk_comment_likes_comment", "comment_id", "comments", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("comment_likes", "fk_comment_likes_user", "user_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("reply_likes", "fk_reply_likes_reply", "reply_id", "comment_replies", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("reply_likes", "fk_reply_likes_user", "user_id", "users", "id", "CASCADE", "CASCADE");

    await addForeignKeyIfMissing("user_follows", "fk_user_follows_follower", "follower_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("user_follows", "fk_user_follows_followee", "followee_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("notifications", "fk_notifications_recipient", "recipient_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("notifications", "fk_notifications_actor", "actor_id", "users", "id", "SET NULL", "CASCADE");

    await addForeignKeyIfMissing("chat_messages", "fk_chat_messages_sender", "sender_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("chat_messages", "fk_chat_messages_receiver", "receiver_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("chat_session_pins", "fk_chat_pins_user", "user_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("chat_session_pins", "fk_chat_pins_peer", "peer_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("chat_session_clears", "fk_chat_clears_user", "user_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("chat_session_clears", "fk_chat_clears_peer", "peer_id", "users", "id", "CASCADE", "CASCADE");

    await addForeignKeyIfMissing("user_punishments", "fk_punishments_user", "user_id", "users", "id", "CASCADE", "CASCADE");
    await addForeignKeyIfMissing("user_punishments", "fk_punishments_creator", "created_by", "users", "id", "RESTRICT", "CASCADE");
}

async function addForeignKeyIfMissing(tableName, constraintName, columnName, refTable, refColumn, onDelete, onUpdate) {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS count FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
        [tableName, constraintName]
    );
    if (Number(rows[0]?.count || 0) > 0) {
        return;
    }
    await pool.query(
        `ALTER TABLE ${tableName} ADD CONSTRAINT ${constraintName} FOREIGN KEY (${columnName}) REFERENCES ${refTable}(${refColumn}) ON DELETE ${onDelete} ON UPDATE ${onUpdate}`
    );
}

async function migrateLegacyEntityIds() {
    const userIdMappings = await buildLegacyIdMappings("users", generateUniqueUserId);
    const threadIdMappings = await buildLegacyIdMappings("threads", generateUniqueThreadId);
    if (userIdMappings.length === 0 && threadIdMappings.length === 0) {
        return;
    }

    await pool.query("START TRANSACTION");
    try {
        for (const mapping of userIdMappings) {
            await migrateUserIdReferences(mapping.oldId, mapping.newId);
        }
        for (const mapping of userIdMappings) {
            await pool.query("UPDATE users SET id = ? WHERE id = ?", [mapping.newId, mapping.oldId]);
        }

        for (const mapping of threadIdMappings) {
            await migrateThreadIdReferences(mapping.oldId, mapping.newId);
        }
        for (const mapping of threadIdMappings) {
            await pool.query("UPDATE threads SET id = ? WHERE id = ?", [mapping.newId, mapping.oldId]);
        }

        await pool.query("COMMIT");
    } catch (error) {
        await pool.query("ROLLBACK");
        throw error;
    }
}

async function buildLegacyIdMappings(tableName, generator) {
    const [legacyRows] = await pool.query(
        `SELECT id FROM ${tableName} WHERE CHAR_LENGTH(id) = 36 AND id LIKE '%-%'`
    );
    if (!Array.isArray(legacyRows) || legacyRows.length === 0) {
        return [];
    }
    const usedSet = new Set();
    const [usedRows] = await pool.query(
        `SELECT id FROM ${tableName} WHERE CHAR_LENGTH(id) = 16 AND id REGEXP '^[0-9]{16}$'`
    );
    for (const row of usedRows) {
        if (row?.id) {
            usedSet.add(String(row.id));
        }
    }
    const mappings = [];
    for (const row of legacyRows) {
        const oldId = String(row?.id || "");
        if (!oldId) {
            continue;
        }
        const newId = await generator(pool, usedSet);
        mappings.push({ oldId, newId });
    }
    return mappings;
}

async function migrateUserIdReferences(oldId, newId) {
    await pool.query("UPDATE boards SET admin_id = ? WHERE admin_id = ?", [newId, oldId]);
    await pool.query("UPDATE threads SET author_id = ? WHERE author_id = ?", [newId, oldId]);
    await pool.query("UPDATE comments SET author_id = ? WHERE author_id = ?", [newId, oldId]);
    await pool.query("UPDATE comment_replies SET author_id = ? WHERE author_id = ?", [newId, oldId]);
    await pool.query("UPDATE comment_likes SET user_id = ? WHERE user_id = ?", [newId, oldId]);
    await pool.query("UPDATE reply_likes SET user_id = ? WHERE user_id = ?", [newId, oldId]);
    await pool.query("UPDATE thread_likes SET user_id = ? WHERE user_id = ?", [newId, oldId]);
    await pool.query("UPDATE user_follows SET follower_id = ? WHERE follower_id = ?", [newId, oldId]);
    await pool.query("UPDATE user_follows SET followee_id = ? WHERE followee_id = ?", [newId, oldId]);
    await pool.query("UPDATE notifications SET recipient_id = ? WHERE recipient_id = ?", [newId, oldId]);
    await pool.query("UPDATE notifications SET actor_id = ? WHERE actor_id = ?", [newId, oldId]);
    await pool.query("UPDATE notifications SET target_id = ? WHERE target_type = 'user' AND target_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_messages SET sender_id = ? WHERE sender_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_messages SET receiver_id = ? WHERE receiver_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_session_pins SET user_id = ? WHERE user_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_session_pins SET peer_id = ? WHERE peer_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_session_clears SET user_id = ? WHERE user_id = ?", [newId, oldId]);
    await pool.query("UPDATE chat_session_clears SET peer_id = ? WHERE peer_id = ?", [newId, oldId]);
    await pool.query("UPDATE thread_views SET viewer_id = ? WHERE viewer_type = 'user' AND viewer_id = ?", [newId, oldId]);
}

async function migrateThreadIdReferences(oldId, newId) {
    await pool.query("UPDATE thread_views SET thread_id = ? WHERE thread_id = ?", [newId, oldId]);
    await pool.query("UPDATE comments SET thread_id = ? WHERE thread_id = ?", [newId, oldId]);
    await pool.query("UPDATE comment_replies SET thread_id = ? WHERE thread_id = ?", [newId, oldId]);
    await pool.query("UPDATE thread_likes SET thread_id = ? WHERE thread_id = ?", [newId, oldId]);
    await pool.query("UPDATE notifications SET target_id = ? WHERE target_type = 'thread' AND target_id = ?", [newId, oldId]);
}
