import { Router } from "express";
import pool from "../../db/pool.js";
import { generateDigits } from "../../utils/captcha.js";
import { sendEmail } from "../../services/email.js";

const router = Router();

const SITE_TITLE = process.env.SITE_TITLE || "江大师工作小屋";
const SITE_LOGO_URL = process.env.SITE_LOGO_URL || "/img/laolong.icon.ico";

function buildRegisterEmailHtml(code) {
    return `
        <div style="font-family: Arial, 'Microsoft YaHei', sans-serif; background: #f5f7fb; padding: 24px;">
            <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden;">
                <div style="background: #1f2937; color: #ffffff; padding: 16px 20px; display: flex; align-items: center;">
                    <img src="${SITE_LOGO_URL}" alt="logo" style="width: 32px; height: 32px; margin-right: 12px;" />
                    <div style="font-size: 18px; font-weight: 600;">${SITE_TITLE}</div>
                </div>
                <div style="padding: 24px; color: #1f2937;">
                    <p style="margin: 0 0 12px; font-size: 14px;">您正在注册 ${SITE_TITLE}</p>
                    <p style="margin: 0 0 20px; font-size: 14px;">您的验证码为：</p>
                    <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #2563eb;">${code}</div>
                    <p style="margin: 20px 0 0; font-size: 12px; color: #6b7280;">验证码 5 分钟内有效，请勿泄露</p>
                </div>
            </div>
        </div>
    `;
}

router.post("/auth/send-code", async (req, res, next) => {
    try {
        const { email } = req.body || {};
        const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
        if (!email || !emailRegex.test(email)) {
            return res.status(400).json({ message: "邮箱格式不正确" });
        }
        const code = generateDigits(6);
        const expiresAt = Date.now() + 5 * 60 * 1000;
        await pool.query(
            "REPLACE INTO email_codes (email, code, expires_at, created_at) VALUES (?, ?, ?, ?)",
            [email, code, expiresAt, Date.now()]
        );
        const html = buildRegisterEmailHtml(code);
        const sendResult = await sendEmail({
            to: email,
            subject: `${SITE_TITLE} 注册验证码`,
            html
        });
        if (sendResult.skipped) {
            console.log("[Email Preview]", { email, code, html });
            return res.json({ message: "验证码已发送", devCode: code });
        }
        return res.json({ message: "验证码已发送" });
    } catch (error) {
        next(error);
    }
});

export default router;
