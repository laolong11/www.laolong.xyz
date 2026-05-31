import pool from "./pool.js";

function formatDayKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}${month}${day}`;
}

export async function getNextThreadId() {
    const connection = await pool.getConnection();
    const dayKey = formatDayKey();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.query(
            "SELECT seq FROM daily_sequences WHERE day_key = ? FOR UPDATE",
            [dayKey]
        );
        let nextSeq = 1;
        if (rows.length > 0) {
            nextSeq = Number(rows[0].seq) + 1;
            await connection.query(
                "UPDATE daily_sequences SET seq = ? WHERE day_key = ?",
                [nextSeq, dayKey]
            );
        } else {
            await connection.query(
                "INSERT INTO daily_sequences (day_key, seq) VALUES (?, ?)",
                [dayKey, nextSeq]
            );
        }
        await connection.commit();
        const timestamp = Date.now();
        return `${timestamp}${String(nextSeq).padStart(4, "0")}`;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
