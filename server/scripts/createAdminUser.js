import bcrypt from "bcryptjs";
import pool from "../db/pool.js";
import { generateUniqueDefaultNickname, generateUniqueUserId } from "../utils/idGenerator.js";

const DEFAULT_AVATAR_URL = "img/head/default_head.png";
const SALT_ROUNDS = 10;

function parseArgs(argv) {
    const params = {};
    for (const arg of argv) {
        if (!arg.startsWith("--")) {
            continue;
        }
        const [rawKey, ...rest] = arg.slice(2).split("=");
        const key = String(rawKey || "").trim();
        const value = rest.join("=").trim();
        if (key) {
            params[key] = value;
        }
    }
    return params;
}

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

function normalizeNickname(value) {
    return String(value || "").trim();
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function ensureAdminRolePrefix() {
    const [rows] = await pool.query("SELECT COUNT(*) AS count FROM role_prefixes WHERE role = 'admin'");
    if (Number(rows[0]?.count || 0) > 0) {
        return;
    }
    const now = new Date();
    await pool.query(
        "INSERT INTO role_prefixes (role, label, bg_color, text_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ["admin", "管理员", "#f6c343", "#1b2a3a", now, now]
    );
}

async function ensureNicknameAvailable(nickname, email) {
    const [rows] = await pool.query("SELECT id, email FROM users WHERE nickname = ? LIMIT 1", [nickname]);
    const hit = rows[0];
    if (!hit) {
        return true;
    }
    return String(hit.email || "").trim().toLowerCase() === email;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const email = normalizeEmail(args.email || process.env.ADMIN_EMAIL);
    const password = String(args.password || process.env.ADMIN_PASSWORD || "").trim();
    let nickname = normalizeNickname(args.nickname || process.env.ADMIN_NICKNAME);

    if (!email || !password) {
        console.error("参数缺失：请提供 --email 与 --password");
        console.error("示例：node scripts/createAdminUser.js --email=admin@example.com --password=StrongPass123 --nickname=系统管理员");
        process.exitCode = 1;
        await pool.end();
        return;
    }

    if (!validateEmail(email)) {
        console.error("邮箱格式无效，请检查 --email 参数");
        process.exitCode = 1;
        await pool.end();
        return;
    }

    if (password.length < 8) {
        console.error("密码长度至少 8 位，请调整 --password 参数");
        process.exitCode = 1;
        await pool.end();
        return;
    }

    if (!nickname) {
        nickname = await generateUniqueDefaultNickname(pool);
    }

    const isNicknameAvailable = await ensureNicknameAvailable(nickname, email);
    if (!isNicknameAvailable) {
        console.error("昵称已被其他账号使用，请更换 --nickname");
        process.exitCode = 1;
        await pool.end();
        return;
    }

    await ensureAdminRolePrefix();

    const [existingRows] = await pool.query("SELECT id, nickname, role FROM users WHERE email = ? LIMIT 1", [email]);
    const existing = existingRows[0];
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date();

    if (existing) {
        await pool.query(
            "UPDATE users SET nickname = ?, password = ?, role = 'admin', updated_at = ? WHERE id = ?",
            [nickname, passwordHash, now, existing.id]
        );
        console.log(`已更新管理员账号: ${email}`);
        console.log(`用户ID: ${existing.id}`);
    } else {
        const userId = await generateUniqueUserId(pool);
        await pool.query(
            "INSERT INTO users (id, nickname, email, password, role, avatar_url, created_at, updated_at) VALUES (?, ?, ?, ?, 'admin', ?, ?, ?)",
            [userId, nickname, email, passwordHash, DEFAULT_AVATAR_URL, now, now]
        );
        console.log(`已创建管理员账号: ${email}`);
        console.log(`用户ID: ${userId}`);
    }

    console.log("完成。可使用该账号直接登录后台。请妥善保管密码。");
    await pool.end();
}

main().catch(async (error) => {
    console.error("创建管理员账号失败:", error);
    process.exitCode = 1;
    try {
        await pool.end();
    } catch (closeError) {
        // ignore pool close errors
    }
});
