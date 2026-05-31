import { Router } from "express";
import pool from "../../db/pool.js";
import { getOnlineUserCount } from "../../utils/online.js";

const router = Router();

router.get("/stats", async (req, res, next) => {
    try {
        const [[membersRow]] = await pool.query("SELECT COUNT(*) AS count FROM users");
        const [[threadsRow]] = await pool.query("SELECT COUNT(*) AS count FROM threads");
        const [[repliesRow]] = await pool.query("SELECT COUNT(*) AS count FROM comments");

        const data = {
            members: Number(membersRow?.count || 0),
            online: getOnlineUserCount(),
            threads: Number(threadsRow?.count || 0),
            replies: Number(repliesRow?.count || 0)
        };

        res.json({ data });
    } catch (error) {
        next(error);
    }
});

export default router;
