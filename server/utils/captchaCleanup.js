import pool from "../db/pool.js";

export async function cleanupExpiredCaptchas() {
    const now = Date.now();
    const [result] = await pool.query(
        "DELETE FROM captcha_codes WHERE expires_at < ?",
        [now]
    );
    return Number(result?.affectedRows || 0);
}

export async function cleanupExpiredEmailCodes() {
    const now = Date.now();
    const [result] = await pool.query(
        "DELETE FROM email_codes WHERE expires_at < ?",
        [now]
    );
    return Number(result?.affectedRows || 0);
}
