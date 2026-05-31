import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import pool from "../db/pool.js";

dotenv.config();

const jwtSecret = process.env.JWT_SECRET || "dev-secret";
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "30d";

export function authRequired(req, res, next) {
    const auth = req.headers.authorization || "";
    const token = auth.replace("Bearer ", "");
    if (!token) {
        return res.status(401).json({ message: "Missing token" });
    }
    try {
        const payload = jwt.verify(token, jwtSecret);
        req.user = payload;
        return next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid token" });
    }
}

export function signToken(payload) {
    return jwt.sign(payload, jwtSecret, { expiresIn: jwtExpiresIn });
}

export function roleRequired(roles = []) {
    const allowed = Array.isArray(roles)
        ? new Set(roles.map((item) => String(item || "").trim()).filter(Boolean))
        : new Set();

    return async function roleGuard(req, res, next) {
        const userId = String(req.user?.id || "").trim();
        if (!userId) {
            return res.status(401).json({ message: "Missing token" });
        }
        try {
            const [rows] = await pool.query(
                "SELECT id, role FROM users WHERE id = ? LIMIT 1",
                [userId]
            );
            const user = rows[0] || null;
            if (!user) {
                return res.status(401).json({ message: "用户不存在" });
            }
            const role = String(user.role || "").trim();
            if (!allowed.has(role)) {
                return res.status(403).json({ message: "无权限访问" });
            }
            req.user.role = role;
            return next();
        } catch (error) {
            return next(error);
        }
    };
}

export const adminRequired = roleRequired(["admin"]);
