import { Router } from "express";
import pool from "../../db/pool.js";

const router = Router();

router.get("/tags", async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            "SELECT name, sort_order FROM thread_tags WHERE name <> '全部' ORDER BY sort_order ASC, created_at ASC"
        );
        const data = rows.map((row) => row.name);
        res.json({ data });
    } catch (error) {
        next(error);
    }
});

export default router;
