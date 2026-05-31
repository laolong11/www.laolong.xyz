let onlineCount = 0;
const onlineUsers = new Map();

export function getOnlineCount() {
    return onlineCount;
}

export function getOnlineUserCount() {
    return onlineUsers.size;
}

export function incrementOnlineCount() {
    onlineCount += 1;
    return onlineCount;
}

export function decrementOnlineCount() {
    onlineCount = Math.max(0, onlineCount - 1);
    return onlineCount;
}

export function markUserOnline(userId) {
    if (!userId) {
        return 0;
    }
    const current = onlineUsers.get(userId) || 0;
    const next = current + 1;
    onlineUsers.set(userId, next);
    return next;
}

export function markUserOffline(userId) {
    if (!userId) {
        return 0;
    }
    const current = onlineUsers.get(userId) || 0;
    const next = Math.max(0, current - 1);
    if (next === 0) {
        onlineUsers.delete(userId);
    } else {
        onlineUsers.set(userId, next);
    }
    return next;
}

export function isUserOnline(userId) {
    if (!userId) {
        return false;
    }
    return (onlineUsers.get(userId) || 0) > 0;
}

export function setOnlineCount(count) {
    const next = Number(count);
    onlineCount = Number.isFinite(next) ? Math.max(0, next) : onlineCount;
    return onlineCount;
}
