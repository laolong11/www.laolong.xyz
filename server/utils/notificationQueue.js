import { queryNotificationCounters, setCachedNotificationCounters, invalidateNotificationCountersCache } from "./notificationCounters.js";

const PROCESS_DELAY_MS = 250;
const pendingTasks = new Map();
let timerId = null;

function scheduleQueueProcessing() {
    if (timerId) {
        return;
    }
    timerId = setTimeout(processQueueBatch, PROCESS_DELAY_MS);
}

async function processQueueBatch() {
    timerId = null;
    if (!pendingTasks.size) {
        return;
    }
    const snapshot = new Map(pendingTasks);
    pendingTasks.clear();

    for (const [userId, action] of snapshot) {
        if (action === "invalidate") {
            invalidateNotificationCountersCache(userId);
            continue;
        }
        if (action === "refresh") {
            try {
                const counters = await queryNotificationCounters(userId);
                setCachedNotificationCounters(userId, counters);
            } catch (error) {
                console.error("Notification queue failed to refresh counters for", userId, error);
            }
        }
    }

    if (pendingTasks.size) {
        scheduleQueueProcessing();
    }
}

export function enqueueNotificationCountersRefresh(userId) {
    if (!userId) {
        return;
    }
    const existing = pendingTasks.get(userId);
    if (existing === "invalidate") {
        return;
    }
    pendingTasks.set(userId, "refresh");
    scheduleQueueProcessing();
}

export function enqueueNotificationCountersInvalidation(userId) {
    if (!userId) {
        return;
    }
    pendingTasks.set(userId, "invalidate");
    scheduleQueueProcessing();
}
