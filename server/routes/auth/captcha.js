import { Router } from "express";
import pool from "../../db/pool.js";
import { v4 as uuidv4 } from "uuid";
import { buildCaptchaSvg, generateDigits } from "../../utils/captcha.js";

const router = Router();

router.get("/captcha", async (req, res, next) => {
    try {
        const code = generateDigits(4);
        const id = uuidv4();
        const expiresAt = Date.now() + 5 * 60 * 1000;
        await pool.query(
            "REPLACE INTO captcha_codes (id, code, expires_at, created_at) VALUES (?, ?, ?, ?)",
            [id, code, expiresAt, Date.now()]
        );
        const svg = buildCaptchaSvg(code);
        const image = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
        res.json({ id, image });
    } catch (error) {
        next(error);
    }
});

export default router;
