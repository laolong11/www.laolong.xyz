import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import { initDatabase } from "./db/init.js";
import { decrementOnlineCount, incrementOnlineCount, markUserOffline, markUserOnline } from "./utils/online.js";
import { cleanupExpiredTrash } from "./utils/threadCleanup.js";
import { cleanupExpiredCaptchas, cleanupExpiredEmailCodes } from "./utils/captchaCleanup.js";
import { cleanupExpiredUnusedOssTempImages } from "./utils/ossCleanup.js";
import healthRoutes from "./routes/system/health.js";
import ipLocationRoutes from "./routes/system/ipLocation.js";
import modulesRoutes from "./routes/system/modules.js";
import boardsRoutes from "./routes/system/boards.js";
import tagsRoutes from "./routes/system/tags.js";
import announcementsRoutes from "./routes/system/announcements.js";
import statsRoutes from "./routes/system/stats.js";
import captchaRoutes from "./routes/auth/captcha.js";
import sendCodeRoutes from "./routes/auth/sendCode.js";
import registerRoutes from "./routes/auth/register.js";
import loginRoutes from "./routes/user/login.js";
import profileRoutes from "./routes/user/profile.js";
import userSearchRoutes from "./routes/user/search.js";
import userFollowRoutes from "./routes/user/follow.js";
import notificationRoutes from "./routes/user/notification.js";
import chatRoutes from "./routes/user/chat.js";
import ossRoutes from "./routes/user/oss.js";
import punishmentRoutes from "./routes/user/punishment.js";
import threadListRoutes from "./routes/threads/list.js";
import threadDetailRoutes from "./routes/threads/detail.js";
import threadCreateRoutes from "./routes/threads/create.js";
import threadCommentRoutes from "./routes/threads/comment.js";
import threadReviewRoutes from "./routes/threads/review.js";
import { closeExpiredPunishmentsAndNotify } from "./utils/punishment.js";

dotenv.config();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const HEARTBEAT_INTERVAL_MS = 30000;
const jwtSecret = process.env.JWT_SECRET || "dev-secret";
const PORT = Number(process.env.PORT || 3000);
const API_DELAY_MS = Number(process.env.API_DELAY_MS || 0);
const TRASH_RETENTION_DAYS = Number(process.env.TRASH_RETENTION_DAYS || 30);
const TRASH_CLEANUP_INTERVAL_MS = Number(
    process.env.TRASH_CLEANUP_INTERVAL_MS || 6 * 60 * 60 * 1000
);
const CAPTCHA_CLEANUP_INTERVAL_MS = Number(
    process.env.CAPTCHA_CLEANUP_INTERVAL_MS || 10 * 60 * 1000
);
const EMAIL_CODE_CLEANUP_INTERVAL_MS = Number(
    process.env.EMAIL_CODE_CLEANUP_INTERVAL_MS || 10 * 60 * 1000
);
const OSS_TEMP_CLEANUP_INTERVAL_MS = Number(
    process.env.OSS_TEMP_CLEANUP_INTERVAL_MS || 6 * 60 * 60 * 1000
);
const PUNISHMENT_CLEANUP_INTERVAL_MS = Number(
    process.env.PUNISHMENT_CLEANUP_INTERVAL_MS || 5 * 60 * 1000
);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");

app.use(cors());
app.use(express.json());
app.get("/", (req, res) => {
    res.redirect(302, "/#/");
});
const spaRedirects = {
    "/search.html": "/#/search",
    "/search": "/#/search",
    "/post_detail.html": "/#/post",
    "/post_detail": "/#/post",
    "/post": "/#/post",
    "/login.html": "/#/login",
    "/login": "/#/login",
    "/personal_center.html": "/#/profile",
    "/personal_center": "/#/profile",
    "/profile": "/#/profile",
    "/messages.html": "/#/messages",
    "/messages": "/#/messages",
    "/chat.html": "/#/chat",
    "/chat": "/#/chat",
    "/create_post.html": "/#/editor"
    ,
    "/create_post": "/#/editor",
    "/editor": "/#/editor"
};

app.get(Object.keys(spaRedirects), (req, res) => {
    const queryIndex = req.originalUrl.indexOf("?");
    const query = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : "";
    const target = `${spaRedirects[req.path]}${query}`;
    res.redirect(302, target);
});
app.use(express.static(publicDir));

function broadcast(event) {
    const payload = JSON.stringify(event);
    wss.clients.forEach((client) => {
        if (client.readyState === 1) {
            client.send(payload);
        }
    });
}

app.set("broadcast", broadcast);

if (API_DELAY_MS > 0) {
    app.use("/api", (req, res, next) => {
        setTimeout(() => {
            next();
        }, API_DELAY_MS);
    });
}

app.use("/api", healthRoutes);
app.use("/api", ipLocationRoutes);
app.use("/api", modulesRoutes);
app.use("/api", boardsRoutes);
app.use("/api", tagsRoutes);
app.use("/api", announcementsRoutes);
app.use("/api", statsRoutes);
app.use("/api", captchaRoutes);
app.use("/api", sendCodeRoutes);
app.use("/api", registerRoutes);
app.use("/api", loginRoutes);
app.use("/api", profileRoutes);
app.use("/api", userSearchRoutes);
app.use("/api", userFollowRoutes);
app.use("/api", notificationRoutes);
app.use("/api", chatRoutes);
app.use("/api", ossRoutes);
app.use("/api", punishmentRoutes);
app.use("/api", threadListRoutes);
app.use("/api", threadDetailRoutes);
app.use("/api", threadCreateRoutes);
app.use("/api", threadCommentRoutes);
app.use("/api", threadReviewRoutes);

wss.on("connection", (ws, req) => {
    const requestUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
    const token = requestUrl.searchParams.get("token");
    let userId = null;
    if (token) {
        let payload = null;
        try {
            payload = jwt.verify(token, jwtSecret);
        } catch (error) {
            ws.close(1008, "Invalid token");
            return;
        }
        userId = payload?.id || null;
        if (!userId) {
            ws.close(1008, "Invalid token");
            return;
        }
    }

    ws.isAlive = true;
    ws._counted = false;
    ws.userId = userId;
    if (userId) {
        ws._counted = true;
        incrementOnlineCount();
        markUserOnline(userId);
    }

    ws.send(JSON.stringify({ type: "欢迎", payload: "连接成功" }));

    ws.on("pong", () => {
        ws.isAlive = true;
    });

    const cleanup = () => {
        if (ws._counted) {
            ws._counted = false;
            decrementOnlineCount();
        }
        if (ws.userId) {
            markUserOffline(ws.userId);
        }
    };

    ws.on("close", cleanup);
    ws.on("error", cleanup);
});

const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((client) => {
        if (client.isAlive === false) {
            client.terminate();
            return;
        }
        client.isAlive = false;
        try {
            client.ping();
        } catch (error) {
            // ignore ping errors
        }
    });
}, HEARTBEAT_INTERVAL_MS);

let trashCleanupTimer = null;
let captchaCleanupTimer = null;
let emailCleanupTimer = null;
let ossTempCleanupTimer = null;
let punishmentCleanupTimer = null;

const scheduleTrashCleanup = () => {
    const run = async () => {
        try {
            const removed = await cleanupExpiredTrash(TRASH_RETENTION_DAYS);
            if (removed > 0) {
                console.log(`[Trash Cleanup] removed ${removed} threads`);
            }
        } catch (error) {
            console.error("[Trash Cleanup] failed", error);
        }
    };
    run();
    return setInterval(run, TRASH_CLEANUP_INTERVAL_MS);
};

const scheduleCaptchaCleanup = () => {
    const run = async () => {
        try {
            const removed = await cleanupExpiredCaptchas();
            if (removed > 0) {
                console.log(`[Captcha Cleanup] removed ${removed} rows`);
            }
        } catch (error) {
            console.error("[Captcha Cleanup] failed", error);
        }
    };
    run();
    return setInterval(run, CAPTCHA_CLEANUP_INTERVAL_MS);
};

const scheduleEmailCodeCleanup = () => {
    const run = async () => {
        try {
            const removed = await cleanupExpiredEmailCodes();
            if (removed > 0) {
                console.log(`[Email Code Cleanup] removed ${removed} rows`);
            }
        } catch (error) {
            console.error("[Email Code Cleanup] failed", error);
        }
    };
    run();
    return setInterval(run, EMAIL_CODE_CLEANUP_INTERVAL_MS);
};

const scheduleOssTempCleanup = () => {
    const run = async () => {
        try {
            const result = await cleanupExpiredUnusedOssTempImages();
            if (result.deleted > 0) {
                console.log(
                    `[OSS Temp Cleanup] deleted=${result.deleted}, scanned=${result.scanned}, inUse=${result.skippedInUse}, retention=${result.skippedRetention}`
                );
            }
        } catch (error) {
            console.error("[OSS Temp Cleanup] failed", error);
        }
    };
    run();
    return setInterval(run, OSS_TEMP_CLEANUP_INTERVAL_MS);
};

const schedulePunishmentCleanup = () => {
    const run = async () => {
        try {
            const result = await closeExpiredPunishmentsAndNotify(app);
            if (result.ended > 0) {
                console.log(`[Punishment Cleanup] ended=${result.ended}, notified=${result.notified}`);
            }
        } catch (error) {
            console.error("[Punishment Cleanup] failed", error);
        }
    };
    run();
    return setInterval(run, PUNISHMENT_CLEANUP_INTERVAL_MS);
};

server.on("close", () => {
    clearInterval(heartbeatInterval);
    if (trashCleanupTimer) {
        clearInterval(trashCleanupTimer);
        trashCleanupTimer = null;
    }
    if (captchaCleanupTimer) {
        clearInterval(captchaCleanupTimer);
        captchaCleanupTimer = null;
    }
    if (emailCleanupTimer) {
        clearInterval(emailCleanupTimer);
        emailCleanupTimer = null;
    }
    if (ossTempCleanupTimer) {
        clearInterval(ossTempCleanupTimer);
        ossTempCleanupTimer = null;
    }
    if (punishmentCleanupTimer) {
        clearInterval(punishmentCleanupTimer);
        punishmentCleanupTimer = null;
    }
});

app.use((err, req, res, next) => {
    console.error("[API Error]", err);
    res.status(500).json({ message: "服务器错误" });
});

initDatabase()
    .then(() => {
        server.listen(PORT, () => {
            console.log(`服务器运行在 http://localhost:${PORT}`);
        });
        trashCleanupTimer = scheduleTrashCleanup();
        captchaCleanupTimer = scheduleCaptchaCleanup();
        emailCleanupTimer = scheduleEmailCodeCleanup();
        ossTempCleanupTimer = scheduleOssTempCleanup();
        punishmentCleanupTimer = schedulePunishmentCleanup();
    })
    .catch((error) => {
        console.error("[DB Init Error]", error);
        process.exit(1);
    });
