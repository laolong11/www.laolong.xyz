import { Router } from "express";
import OSS from "ali-oss";
import multer from "multer";
import { authRequired } from "../../middlewares/auth.js";

const router = Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

const defaultBucket = String(process.env.OSS_BUCKET || "").trim();
const allowedBuckets = String(process.env.OSS_ALLOWED_BUCKETS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function sanitizeFolder(input, fallback) {
    const raw = String(input || fallback || "").trim();
    const cleaned = raw
        .replace(/\\/g, "/")
        .replace(/^\/+|\/+$/g, "")
        .replace(/\.\./g, "")
        .replace(/\s+/g, "-")
        .replace(/\/+/g, "/");
    return cleaned || fallback;
}

function sanitizeFileName(name) {
    return String(name || "file")
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 80);
}

function pickBucket(candidate) {
    const value = String(candidate || defaultBucket || "").trim();
    if (!value) {
        throw new Error("OSS bucket 未配置");
    }
    if (allowedBuckets.length > 0 && !allowedBuckets.includes(value)) {
        throw new Error("bucket 不在允许列表中");
    }
    return value;
}

function createClient(bucket) {
    const region = String(process.env.OSS_REGION || "").trim();
    const accessKeyId = String(process.env.OSS_ACCESS_KEY_ID || "").trim();
    const accessKeySecret = String(process.env.OSS_ACCESS_KEY_SECRET || "").trim();
    const endpoint = String(process.env.OSS_ENDPOINT || "").trim();

    if (!region || !accessKeyId || !accessKeySecret) {
        throw new Error("OSS 凭据未配置");
    }

    const options = {
        region,
        accessKeyId,
        accessKeySecret,
        bucket
    };

    if (endpoint) {
        options.endpoint = endpoint;
    }

    return new OSS(options);
}

function getPublicUrl(bucket, key) {
    const customBase = String(process.env.OSS_PUBLIC_BASE_URL || "").trim();
    if (customBase) {
        return `${customBase.replace(/\/$/, "")}/${key}`;
    }
    const endpoint = String(process.env.OSS_ENDPOINT || "").trim().replace(/^https?:\/\//, "");
    if (endpoint) {
        return `https://${bucket}.${endpoint}/${key}`;
    }
    return `https://${bucket}.oss-cn-hangzhou.aliyuncs.com/${key}`;
}

function parseKeyFromUrl(value) {
    const input = String(value || "").trim();
    if (!input) {
        return "";
    }
    try {
        const url = new URL(input);
        return decodeURIComponent((url.pathname || "").replace(/^\//, ""));
    } catch (error) {
        return input.replace(/^\//, "");
    }
}

router.post("/oss/upload", authRequired, upload.single("file"), async (req, res, next) => {
    try {
        const file = req.file;
        if (!file) {
            return res.status(400).json({ message: "缺少上传文件" });
        }
        if (!String(file.mimetype || "").toLowerCase().startsWith("image/")) {
            return res.status(400).json({ message: "仅支持图片上传" });
        }
        if (Number(file.size || 0) > 10 * 1024 * 1024) {
            return res.status(400).json({ message: "图片大小不能超过10MB" });
        }

        const bucket = pickBucket(req.body?.bucket);
        const folder = sanitizeFolder(req.body?.folder, `temp/${req.user.id}/uploads`);
        const client = createClient(bucket);

        const now = new Date();
        const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
        const fileName = sanitizeFileName(file.originalname || `image-${Date.now()}.png`);
        const objectKey = `${folder}/${day}-${Date.now()}-${fileName}`;

        await client.put(objectKey, file.buffer, {
            headers: {
                "Content-Type": file.mimetype
            }
        });

        return res.json({
            data: {
                url: getPublicUrl(bucket, objectKey),
                key: objectKey,
                bucket,
                size: Number(file.size || 0)
            }
        });
    } catch (error) {
        if (error?.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ message: "图片大小不能超过10MB" });
        }
        next(error);
    }
});

router.delete("/oss/object", authRequired, async (req, res, next) => {
    try {
        const bucket = pickBucket(req.body?.bucket);
        const key = parseKeyFromUrl(req.body?.key || req.body?.url);
        if (!key) {
            return res.status(400).json({ message: "缺少对象key" });
        }

        const safePrefix = `temp/${req.user.id}/`;
        if (!key.startsWith(safePrefix)) {
            return res.status(403).json({ message: "仅允许删除当前用户临时上传文件" });
        }

        const client = createClient(bucket);
        await client.delete(key);
        return res.json({ data: { deleted: true, key, bucket } });
    } catch (error) {
        next(error);
    }
});

export default router;
