const DEFAULT_ADMIN_PREFIX = {
    label: "管理员",
    bgColor: "#f6c343",
    textColor: "#1b2a3a"
};

const DEFAULT_MODERATOR_PREFIX = {
    label: "版主",
    bgColor: "#2f6fe4",
    textColor: "#ffffff"
};

const DEFAULT_SUB_MODERATOR_PREFIX = {
    label: "小版主",
    bgColor: "#f59e0b",
    textColor: "#1f2937"
};

function sanitizeModeratorLabel({ boardName, rolePrefixLabel, fallbackLabel }) {
    const boardText = String(boardName || "").trim();
    if (boardText) {
        return boardText;
    }
    const source = String(rolePrefixLabel || fallbackLabel || "").trim();
    const cleaned = source.replace(/小版主|版主/g, "").trim();
    return cleaned || source;
}

export function buildUserPrefix({ role, rolePrefixLabel, rolePrefixBgColor, rolePrefixTextColor, boardName }) {
    if (!role || role === "user") {
        return null;
    }

    if (role === "admin") {
        const label = rolePrefixLabel || DEFAULT_ADMIN_PREFIX.label;
        return {
            label,
            bgColor: rolePrefixBgColor || DEFAULT_ADMIN_PREFIX.bgColor,
            textColor: rolePrefixTextColor || DEFAULT_ADMIN_PREFIX.textColor
        };
    }

    if (role === "moderator") {
        const label = sanitizeModeratorLabel({
            boardName,
            rolePrefixLabel,
            fallbackLabel: DEFAULT_MODERATOR_PREFIX.label
        });
        return {
            label,
            bgColor: rolePrefixBgColor || DEFAULT_MODERATOR_PREFIX.bgColor,
            textColor: rolePrefixTextColor || DEFAULT_MODERATOR_PREFIX.textColor
        };
    }

    if (role === "sub_moderator") {
        const label = sanitizeModeratorLabel({
            boardName,
            rolePrefixLabel,
            fallbackLabel: DEFAULT_SUB_MODERATOR_PREFIX.label
        });
        return {
            label,
            bgColor: rolePrefixBgColor || DEFAULT_SUB_MODERATOR_PREFIX.bgColor,
            textColor: rolePrefixTextColor || DEFAULT_SUB_MODERATOR_PREFIX.textColor
        };
    }

    return null;
}
