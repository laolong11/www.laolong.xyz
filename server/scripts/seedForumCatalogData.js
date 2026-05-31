import { v4 as uuidv4 } from "uuid";
import pool from "../db/pool.js";

const TAG_TARGET_COUNT = 100;
const MODULE_TARGET_COUNT = 100;
const SUB_MODULES_PER_MODULE = 100;

const TAG_PREFIXES = [
    "云原生", "前端", "后端", "数据库", "算法", "模型", "网络", "安全", "系统", "架构",
    "性能", "编译", "容器", "消息", "治理", "测试", "观测", "缓存", "检索", "多模态"
];

const TAG_SUFFIXES = [
    "实践", "方案", "设计", "工程", "策略", "调优", "协议", "探索", "指南", "方法", "生态", "规范"
];

const MODULE_PREFIXES = [
    "星河", "云图", "青岚", "曜石", "苍穹", "霁月", "沧海", "流萤", "晨曦", "玄枢"
];

const MODULE_SUFFIXES = [
    "工坊", "智库", "驿站", "研社", "学堂", "实验", "引擎", "矩阵", "中枢", "前沿"
];

const SUB_MODULE_PREFIXES = [
    "接口", "数据", "算法", "工程", "测试", "部署", "性能", "图形", "检索", "搜索",
    "日志", "审计", "安全", "消息", "缓存", "调度", "建模", "推理", "训练", "编译",
    "网关", "协议", "容器", "前端", "后端"
];

const SUB_MODULE_SUFFIXES = ["工坊", "研室", "驿站", "实践"];

const ANNOUNCEMENTS = [
    "站点完成内容分区重构，检索与浏览体验已同步升级。",
    "社区新增专题模块导航，推荐在发帖前先选择对应主题。",
    "标签体系已扩展，欢迎在发布时使用更精确的技术标签。",
    "近期将上线内容质量看板，帮助作者追踪互动表现。",
    "发帖编辑器已优化草稿保护机制，异常关闭也能恢复。",
    "小模块分类持续完善中，后续会根据活跃度动态调整排序。",
    "通知中心支持按类型筛选，系统消息与互动消息可分开查看。",
    "站点夜间维护窗口已缩短，尽量减少对正常访问的影响。",
    "搜索结果页新增相关度优化，长关键词命中率明显提升。",
    "帖子详情页加载策略优化，弱网环境下首屏响应更稳定。",
    "评论区支持更完整的引用链路，讨论上下文更清晰。",
    "消息系统已完成结构升级，后续将逐步开放更多提醒类型。",
    "版块管理工具持续增强，欢迎反馈你希望新增的管理能力。",
    "平台将开展专题征文活动，优质内容会获得首页曝光支持。",
    "热门榜计算逻辑已更新，近期互动权重与时效权重更均衡。",
    "账号安全策略正在升级，建议定期更新密码并开启安全提醒。",
    "站内资源导航已补充常用开发工具，便于快速查找资料。",
    "我们正在完善移动端体验，后续会逐步统一交互反馈细节。",
    "系统日志审计能力已加强，异常请求识别与拦截更加及时。",
    "感谢大家持续反馈，我们会优先处理高频问题并持续迭代。"
];

function buildNames(prefixes, suffixes, targetCount, maxLength = 40) {
    const result = [];
    for (const prefix of prefixes) {
        for (const suffix of suffixes) {
            const name = `${prefix}${suffix}`.slice(0, maxLength);
            if (!result.includes(name)) {
                result.push(name);
            }
            if (result.length >= targetCount) {
                return result;
            }
        }
    }
    return result;
}

async function getMaxSortOrder(tableName) {
    const [rows] = await pool.query(`SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM ${tableName}`);
    return Number(rows[0]?.maxOrder || 0);
}

async function seedTags() {
    const candidateNames = buildNames(TAG_PREFIXES, TAG_SUFFIXES, TAG_TARGET_COUNT, 40);
    if (candidateNames.length < TAG_TARGET_COUNT) {
        throw new Error("可用标签名称不足，请扩展词库后重试");
    }

    const [rows] = await pool.query("SELECT name FROM thread_tags");
    const existing = new Set(rows.map((row) => String(row.name || "").trim()).filter(Boolean));
    let sortOrder = await getMaxSortOrder("thread_tags");
    let inserted = 0;

    for (const name of candidateNames) {
        if (existing.has(name)) {
            continue;
        }
        sortOrder += 1;
        const now = new Date();
        await pool.query(
            "INSERT INTO thread_tags (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            [uuidv4(), name, sortOrder, now, now]
        );
        inserted += 1;
        existing.add(name);
    }

    return { inserted, totalCandidates: candidateNames.length };
}

async function seedModulesAndSubModules() {
    const moduleTitles = buildNames(MODULE_PREFIXES, MODULE_SUFFIXES, MODULE_TARGET_COUNT, 6).map((name) => name.slice(0, 6));
    const subModuleNames = buildNames(SUB_MODULE_PREFIXES, SUB_MODULE_SUFFIXES, SUB_MODULES_PER_MODULE, 6).map((name) => name.slice(0, 6));

    if (moduleTitles.length < MODULE_TARGET_COUNT) {
        throw new Error("可用模块名称不足，请扩展词库后重试");
    }
    if (subModuleNames.length < SUB_MODULES_PER_MODULE) {
        throw new Error("可用小模块名称不足，请扩展词库后重试");
    }

    const [moduleRows] = await pool.query("SELECT id, title FROM modules");
    const moduleTitleToId = new Map();
    for (const row of moduleRows) {
        const title = String(row.title || "").trim();
        const id = String(row.id || "").trim();
        if (title && id && !moduleTitleToId.has(title)) {
            moduleTitleToId.set(title, id);
        }
    }

    let moduleSortOrder = await getMaxSortOrder("modules");
    let insertedModules = 0;

    for (const title of moduleTitles) {
        if (moduleTitleToId.has(title)) {
            continue;
        }
        moduleSortOrder += 1;
        const now = new Date();
        const moduleId = uuidv4();
        await pool.query(
            "INSERT INTO modules (id, title, description, sort_order, admin_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [moduleId, title, `${title}专题讨论区`, moduleSortOrder, null, now, now]
        );
        moduleTitleToId.set(title, moduleId);
        insertedModules += 1;
    }

    const selectedModuleTitles = moduleTitles.slice(0, MODULE_TARGET_COUNT);
    let insertedSubModules = 0;

    for (const title of selectedModuleTitles) {
        const moduleId = moduleTitleToId.get(title);
        if (!moduleId) {
            continue;
        }

        const [boardRows] = await pool.query("SELECT name FROM boards WHERE module_id = ?", [moduleId]);
        const existingBoardNames = new Set(boardRows.map((row) => String(row.name || "").trim()).filter(Boolean));

        for (const boardName of subModuleNames) {
            if (existingBoardNames.has(boardName)) {
                continue;
            }
            const now = new Date();
            await pool.query(
                "INSERT INTO boards (id, name, description, admin_id, module_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    uuidv4(),
                    boardName,
                    `${title} · ${boardName} 小模块`,
                    uuidv4(),
                    moduleId,
                    now,
                    now
                ]
            );
            insertedSubModules += 1;
            existingBoardNames.add(boardName);
        }
    }

    return {
        insertedModules,
        insertedSubModules,
        targetModules: MODULE_TARGET_COUNT,
        targetSubModulesPerModule: SUB_MODULES_PER_MODULE
    };
}

async function seedAnnouncements() {
    const [rows] = await pool.query("SELECT content FROM announcements");
    const existing = new Set(rows.map((row) => String(row.content || "").trim()).filter(Boolean));
    let sortOrder = await getMaxSortOrder("announcements");
    let inserted = 0;

    for (const content of ANNOUNCEMENTS) {
        if (existing.has(content)) {
            continue;
        }
        sortOrder += 1;
        const now = new Date();
        await pool.query(
            "INSERT INTO announcements (id, content, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            [uuidv4(), content, sortOrder, now, now]
        );
        inserted += 1;
        existing.add(content);
    }

    return { inserted, totalCandidates: ANNOUNCEMENTS.length };
}

async function main() {
    console.log("=== 开始插入目录类基础数据（标签/模块/小模块/公告）===");
    try {
        const tagResult = await seedTags();
        const moduleResult = await seedModulesAndSubModules();
        const announcementResult = await seedAnnouncements();

        console.log(`标签：新增 ${tagResult.inserted} 条（候选 ${tagResult.totalCandidates}）`);
        console.log(`模块：新增 ${moduleResult.insertedModules} 条（目标 ${moduleResult.targetModules}）`);
        console.log(
            `小模块：新增 ${moduleResult.insertedSubModules} 条（每模块目标 ${moduleResult.targetSubModulesPerModule}）`
        );
        console.log(`公告：新增 ${announcementResult.inserted} 条（候选 ${announcementResult.totalCandidates}）`);
        console.log("=== 数据插入完成 ===");
    } catch (error) {
        console.error("数据插入失败:", error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
