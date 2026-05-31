import OSS from "ali-oss";
import pool from "../db/pool.js";

const defaultBucket = String(process.env.OSS_BUCKET || "").trim();
const allowedBuckets = String(process.env.OSS_ALLOWED_BUCKETS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function pickBucket(candidate) {
    const bucket = String(candidate || defaultBucket || "").trim();
    if (!bucket) {
        return "";
    }
    if (allowedBuckets.length > 0 && !allowedBuckets.includes(bucket)) {
        return "";
    }
    return bucket;
}

function getConfiguredBuckets() {
    const values = Array.from(new Set([defaultBucket, ...allowedBuckets].filter(Boolean)));
    return values;
}

function createClient(bucket) {
    const region = String(process.env.OSS_REGION || "").trim();
    const accessKeyId = String(process.env.OSS_ACCESS_KEY_ID || "").trim();
    const accessKeySecret = String(process.env.OSS_ACCESS_KEY_SECRET || "").trim();
    const endpoint = String(process.env.OSS_ENDPOINT || "").trim();

    if (!region || !accessKeyId || !accessKeySecret || !bucket) {
        return null;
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

function parseKeyFromUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) {
        return "";
    }
    try {
        const url = new URL(raw);
        return decodeURIComponent(String(url.pathname || "").replace(/^\/+/, ""));
    } catch (error) {
        const withoutQuery = raw.split("?")[0].split("#")[0];
        return decodeURIComponent(withoutQuery.replace(/^\/+/, ""));
    }
}

function parseBucketFromUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) {
        return "";
    }
    try {
        const url = new URL(raw);
        const host = String(url.hostname || "").trim();
        if (!host.includes(".")) {
            return "";
        }
        const candidate = host.split(".")[0] || "";
        return pickBucket(candidate);
    } catch (error) {
        return "";
    }
}

function normalizeDateValue(value) {
    if (!value) {
        return 0;
    }
    if (value instanceof Date) {
        return value.getTime();
    }
    const timestamp = new Date(value).getTime();
    return Number.isNaN(timestamp) ? 0 : timestamp;
}

function parseTimestampFromObjectKey(key) {
    const input = String(key || "");
    const match = input.match(/\/(?:\d{8})-(\d{13})-/);
    if (!match) {
        return 0;
    }
    const value = Number(match[1]);
    return Number.isFinite(value) ? value : 0;
}

function normalizeOssKey(rawKey) {
    const key = String(rawKey || "").trim().replace(/^\/+/, "");
    return key;
}

function isTempUserObjectKey(key) {
    return /^temp\/\d+\//.test(String(key || ""));
}

function makeBucketKey(bucket, key) {
    return `${bucket}::${key}`;
}

function addInUseKey(inUseSet, buckets, key, parsedBucket) {
    const normalizedKey = normalizeOssKey(key);
    if (!normalizedKey || !isTempUserObjectKey(normalizedKey)) {
        return;
    }
    const bucket = pickBucket(parsedBucket);
    if (bucket) {
        inUseSet.add(makeBucketKey(bucket, normalizedKey));
        return;
    }
    for (const candidate of buckets) {
        inUseSet.add(makeBucketKey(candidate, normalizedKey));
    }
}

async function collectInUseOssKeys() {
    const inUse = new Set();
    const buckets = getConfiguredBuckets();

    const [avatarRows] = await pool.query(
        "SELECT avatar_url FROM users WHERE avatar_url IS NOT NULL AND avatar_url <> ''"
    );
    for (const row of avatarRows) {
        const url = String(row.avatar_url || "").trim();
        if (!url) {
            continue;
        }
        const key = parseKeyFromUrl(url);
        const bucket = parseBucketFromUrl(url);
        addInUseKey(inUse, buckets, key, bucket);
    }

    const [threadRows] = await pool.query(
        "SELECT content FROM threads WHERE status <> 'trash' AND content IS NOT NULL AND content <> ''"
    );
    for (const row of threadRows) {
        const urls = extractImageUrlsFromHtml(row.content || "");
        for (const url of urls) {
            const key = parseKeyFromUrl(url);
            const bucket = parseBucketFromUrl(url);
            addInUseKey(inUse, buckets, key, bucket);
        }
    }

    const [punishmentRows] = await pool.query(
        "SELECT appeal_evidence_json FROM user_punishments WHERE appeal_evidence_json IS NOT NULL"
    );
    for (const row of punishmentRows) {
        const raw = row?.appeal_evidence_json;
        let urls = [];
        if (Array.isArray(raw)) {
            urls = raw;
        } else if (typeof raw === "string") {
            try {
                const parsed = JSON.parse(raw);
                urls = Array.isArray(parsed) ? parsed : [];
            } catch (error) {
                urls = [];
            }
        }
        for (const url of urls) {
            const key = parseKeyFromUrl(url);
            const bucket = parseBucketFromUrl(url);
            addInUseKey(inUse, buckets, key, bucket);
        }
    }

    return inUse;
}

async function listAllObjects(client, prefix) {
    let marker = "";
    const objects = [];
    do {
        const response = await client.list({
            prefix,
            marker,
            "max-keys": 1000
        });
        if (Array.isArray(response?.objects) && response.objects.length > 0) {
            objects.push(...response.objects);
        }
        marker = response?.nextMarker || "";
        if (!response?.isTruncated) {
            break;
        }
    } while (marker);
    return objects;
}

export function extractImageUrlsFromHtml(html) {
    const content = String(html || "");
    if (!content) {
        return [];
    }
    const urls = [];
    const regex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    let match = regex.exec(content);
    while (match) {
        const url = String(match[1] || "").trim();
        if (url) {
            urls.push(url);
        }
        match = regex.exec(content);
    }
    return Array.from(new Set(urls));
}

export async function deleteOssImagesByUrls(urls, authorId) {
    if (!Array.isArray(urls) || !urls.length) {
        return;
    }
    const userId = String(authorId || "").trim();
    if (!userId) {
        return;
    }

    const clientMap = new Map();

    for (const url of urls) {
        const key = parseKeyFromUrl(url);
        if (!key || !key.startsWith(`temp/${userId}/`)) {
            continue;
        }
        const bucket = parseBucketFromUrl(url) || pickBucket(defaultBucket);
        if (!bucket) {
            continue;
        }
        if (!clientMap.has(bucket)) {
            const client = createClient(bucket);
            if (!client) {
                continue;
            }
            clientMap.set(bucket, client);
        }
        const client = clientMap.get(bucket);
        try {
            await client.delete(key);
        } catch (error) {
            // ignore oss delete failures
        }
    }
}

export async function cleanupExpiredUnusedOssTempImages(options = {}) {
    const retentionHours = Number(options.retentionHours || process.env.OSS_TEMP_RETENTION_HOURS || 24);
    const retentionMs = Math.max(1, retentionHours) * 60 * 60 * 1000;
    const now = Date.now();

    const buckets = getConfiguredBuckets();
    if (!buckets.length) {
        return { scanned: 0, deleted: 0, skippedInUse: 0, skippedRetention: 0, skippedInvalid: 0 };
    }

    const inUseKeys = await collectInUseOssKeys();
    let scanned = 0;
    let deleted = 0;
    let skippedInUse = 0;
    let skippedRetention = 0;
    let skippedInvalid = 0;

    for (const bucket of buckets) {
        const client = createClient(bucket);
        if (!client) {
            continue;
        }
        let objects = [];
        try {
            objects = await listAllObjects(client, "temp/");
        } catch (error) {
            continue;
        }

        for (const object of objects) {
            const key = normalizeOssKey(object?.name || object?.key || "");
            if (!key || !isTempUserObjectKey(key)) {
                skippedInvalid += 1;
                continue;
            }
            scanned += 1;

            const marker = makeBucketKey(bucket, key);
            if (inUseKeys.has(marker)) {
                skippedInUse += 1;
                continue;
            }

            const lastModified = normalizeDateValue(object?.lastModified);
            const fallbackTimestamp = parseTimestampFromObjectKey(key);
            const createdAt = lastModified || fallbackTimestamp;
            if (!createdAt || now - createdAt < retentionMs) {
                skippedRetention += 1;
                continue;
            }

            try {
                await client.delete(key);
                deleted += 1;
            } catch (error) {
                // ignore single object delete failure
            }
        }
    }

    return {
        scanned,
        deleted,
        skippedInUse,
        skippedRetention,
        skippedInvalid
    };
}
