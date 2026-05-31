import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../../db/pool.js";
import { broadcastNotificationCreated, createNotification } from "../../utils/notification.js";
import { generateUniqueDefaultNickname, generateUniqueUserId } from "../../utils/idGenerator.js";

const router = Router();
const SALT_ROUNDS = 10;

function isExpired(expiresAt) {
    return !expiresAt || Date.now() > Number(expiresAt);
}

router.post("/auth/register", async (req, res, next) => {
    try {
        const {
            nickname,
            email,
            emailCode,
            password,
            confirmPassword,
            captchaId,
            captchaCode
        } = req.body || {};

        const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
        const passwordRegex = /^[A-Za-z0-9]{8,12}$/;
        if (!email || !emailRegex.test(email)) {
            return res.status(400).json({ message: "邮箱格式不正确" });
        }
        if (!password || !passwordRegex.test(password)) {
            return res.status(400).json({ message: "密码需为 8-12 位数字或字母" });
        }
        if (password !== confirmPassword) {
            return res.status(400).json({ message: "两次密码不一致" });
        }
        if (!captchaId || !captchaCode) {
            return res.status(400).json({ message: "请填写图片验证码" });
        }

        const [captchaRows] = await pool.query(
            "SELECT code, expires_at FROM captcha_codes WHERE id = ?",
            [captchaId]
        );
        const captcha = captchaRows[0];
        if (!captcha || isExpired(captcha.expires_at) || captcha.code !== String(captchaCode).trim()) {
            return res.status(400).json({ message: "图片验证码错误或已过期" });
        }

        const [emailRows] = await pool.query(
            "SELECT code, expires_at FROM email_codes WHERE email = ?",
            [email]
        );
        const emailRecord = emailRows[0];
        if (!emailRecord || isExpired(emailRecord.expires_at) || emailRecord.code !== String(emailCode).trim()) {
            return res.status(400).json({ message: "邮箱验证码错误或已过期" });
        }

        const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
        if (existing.length > 0) {
            return res.status(409).json({ message: "该邮箱已注册" });
        }

        const id = await generateUniqueUserId(pool);
        const finalNickname = nickname && String(nickname).trim()
            ? String(nickname).trim()
            : await generateUniqueDefaultNickname(pool);
        if (Array.from(finalNickname).length > 10) {
            return res.status(400).json({ message: "昵称不能超过10个字符" });
        }
        const now = new Date();
        const avatarUrl = "img/head/default_head.png";
        
        // 使用bcrypt加密密码
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
        
        await pool.query(
            "INSERT INTO users (id, nickname, email, password, role, avatar_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [id, finalNickname, email, hashedPassword, "user", avatarUrl, now, now]
        );
        const notificationId = await createNotification({
            recipientId: id,
            type: "register_success",
            category: "system",
            title: "注册成功",
            content: "欢迎来到江大师工作小屋，开始你的首次探索吧"
        });
        broadcastNotificationCreated(req, notificationId, id);
        await pool.query("DELETE FROM email_codes WHERE email = ?", [email]);
        await pool.query("DELETE FROM captcha_codes WHERE id = ?", [captchaId]);
        return res.json({
            user: {
                id,
                nickname: finalNickname,
                email,
                role: "user",
                avatarUrl
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
