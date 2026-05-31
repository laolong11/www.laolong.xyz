import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import pool from "../db/pool.js";
import { generateUniqueThreadId, generateUniqueUserId } from "../utils/idGenerator.js";

/**
 * 生成并插入测试数据到数据库
 * 包含：管理员账号、版主账号、测试帖子和评论
 */

const SALT_ROUNDS = 10;

async function generatePasswordHash(password) {
    return await bcrypt.hash(password, SALT_ROUNDS);
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function pickRandomTags(allTags, count) {
    const copy = [...allTags];
    const tags = [];
    while (tags.length < count && copy.length > 0) {
        const index = Math.floor(Math.random() * copy.length);
        tags.push(copy.splice(index, 1)[0]);
    }
    return tags;
}

function pickBoardIdByTags(tagList, boards) {
    const tags = Array.isArray(tagList) ? tagList : [];
    const boardMap = new Map(boards.map((board) => [board.name, board.id]));
    if (tags.includes("开源")) {
        return boardMap.get("开源协作") || boards[0]?.id;
    }
    if (tags.includes("前端")) {
        return boardMap.get("前端生态") || boards[0]?.id;
    }
    if (tags.includes("数据库")) {
        return boardMap.get("数据库工程") || boards[0]?.id;
    }
    if (tags.includes("AI")) {
        return boardMap.get("智能系统") || boards[0]?.id;
    }
    return boards[0]?.id;
}

function randomDateBetween(start, end) {
    const startTime = start.getTime();
    const endTime = end.getTime();
    const target = startTime + Math.random() * (endTime - startTime);
    return new Date(target);
}

function getNoonBoundary(now) {
    const end = new Date(now);
    end.setMinutes(0, 0, 0);
    if (end.getHours() < 12) {
        end.setDate(end.getDate() - 1);
    }
    end.setHours(12);
    return end;
}

function getRangeWindow(rangeKey) {
    const end = getNoonBoundary(new Date());
    const start = new Date(end);
    if (rangeKey === "day") {
        start.setDate(start.getDate() - 1);
    } else if (rangeKey === "week") {
        const day = (start.getDay() + 6) % 7;
        start.setDate(start.getDate() - day);
        start.setHours(12, 0, 0, 0);
    } else if (rangeKey === "month") {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
    } else if (rangeKey === "year") {
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
    }
    return { start, end };
}

async function main() {
    console.log("=== 开始生成并插入测试数据 ===\n");

    try {
        // 先清理旧的测试数据（可选）
        console.log("清理旧的测试数据...");
        await pool.query("DELETE FROM thread_likes");
        await pool.query("DELETE FROM thread_views");
        await pool.query("DELETE FROM reply_likes");
        await pool.query("DELETE FROM comment_likes");
        await pool.query("DELETE FROM comment_replies");
        await pool.query("DELETE FROM comments WHERE author_name LIKE '%用户%' OR author_name LIKE '%管理员%' OR author_name LIKE '%版主%'");
        await pool.query("DELETE FROM threads WHERE author_email LIKE '%@jiangshi.com' OR author_email LIKE '%@example.com'");
        await pool.query("DELETE FROM announcements");
        await pool.query("DELETE FROM modules");
        await pool.query("DELETE FROM boards");
        await pool.query("DELETE FROM role_prefixes");
        await pool.query("DELETE FROM thread_tags");
        await pool.query("DELETE FROM users WHERE email LIKE '%@jiangshi.com' OR email LIKE '%@example.com'");
        console.log("✓ 旧数据已清理\n");

        // 1. 生成并插入用户数据
        const baseUsers = [
            {
                id: uuidv4(),
                nickname: "系统管理员",
                email: "admin@jiangshi.com",
                password: "Admin123456",
                role: "admin",
                avatarUrl: "img/head/default_head.png",
                gender: "男",
                region: "四川 成都",
                bio: "站长，关注编译优化与社区建设",
                birthDate: "1992-06-18",
                education: {
                    school: "四川大学",
                    major: "计算机科学与技术",
                    level: "本科",
                    enrollDate: "2010-09-01"
                }
            },
            {
                id: uuidv4(),
                nickname: "版主小江",
                email: "moderator@jiangshi.com",
                password: "Mod123456",
                role: "moderator",
                avatarUrl: "img/head/default_head.png",
                gender: "女",
                region: "上海",
                bio: "关注前端与开源协作",
                birthDate: "1995-03-12",
                education: {
                    school: "复旦大学",
                    major: "软件工程",
                    level: "硕士",
                    enrollDate: "2017-09-01"
                }
            },
            {
                id: uuidv4(),
                nickname: "版主Mika",
                email: "moderator2@jiangshi.com",
                password: "Mod123456",
                role: "moderator",
                avatarUrl: "img/head/default_head.png",
                gender: "女",
                region: "杭州",
                bio: "专注数据库与系统工程",
                birthDate: "1994-12-08",
                education: {
                    school: "浙江大学",
                    major: "计算机科学",
                    level: "硕士",
                    enrollDate: "2016-09-01"
                }
            },
            {
                id: uuidv4(),
                nickname: "版主Leo",
                email: "moderator3@jiangshi.com",
                password: "Mod123456",
                role: "moderator",
                avatarUrl: "img/head/default_head.png",
                gender: "男",
                region: "深圳",
                bio: "关注AI与系统性能调优",
                birthDate: "1993-05-22",
                education: {
                    school: "中南大学",
                    major: "软件工程",
                    level: "硕士",
                    enrollDate: "2015-09-01"
                }
            },
            {
                id: uuidv4(),
                nickname: "普通用户Alice",
                email: "alice@example.com",
                password: "User123456",
                role: "user",
                avatarUrl: "img/head/default_head.png",
                gender: "女",
                region: "北京",
                bio: "研究可视化与大规模渲染",
                birthDate: "1998-11-03",
                education: {
                    school: "北京邮电大学",
                    major: "信息可视化",
                    level: "本科",
                    enrollDate: "2016-09-01"
                }
            },
            {
                id: uuidv4(),
                nickname: "普通用户Bob",
                email: "bob@example.com",
                password: "User123456",
                role: "user",
                avatarUrl: "img/head/default_head.png",
                gender: "男",
                region: "广州",
                bio: "后端开发，数据库优化爱好者",
                birthDate: "1996-08-20",
                education: {
                    school: "中山大学",
                    major: "计算机科学",
                    level: "本科",
                    enrollDate: "2014-09-01"
                }
            }
        ];

        const extraUsers = Array.from({ length: 20 }, (_, index) => {
            const num = String(index + 1).padStart(3, "0");
            return {
                id: uuidv4(),
                nickname: `测试用户${num}`,
                email: `user${num}@example.com`,
                password: "User123456",
                role: "user",
                avatarUrl: "img/head/default_head.png",
                gender: index % 2 === 0 ? "男" : "女",
                region: "国内",
                bio: "测试账号",
                birthDate: "1997-01-01",
                education: {
                    school: "测试大学",
                    major: "计算机",
                    level: "本科",
                    enrollDate: "2015-09-01"
                }
            };
        });

        const userIdSet = new Set();
        const users = [];
        for (const user of [...baseUsers, ...extraUsers]) {
            users.push({
                ...user,
                id: await generateUniqueUserId(pool, userIdSet)
            });
        }

        console.log("插入用户数据...");
        for (const user of users) {
            const hashedPassword = await generatePasswordHash(user.password);
            const now = new Date();
            await pool.query(
                "INSERT INTO users (id, nickname, email, password, role, avatar_url, gender, region, bio, birth_date, education_school, education_major, education_level, education_enroll_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    user.id,
                    user.nickname,
                    user.email,
                    hashedPassword,
                    user.role,
                    user.avatarUrl,
                    user.gender,
                    user.region,
                    user.bio,
                    user.birthDate,
                    user.education.school,
                    user.education.major,
                    user.education.level,
                    user.education.enrollDate,
                    now,
                    now
                ]
            );
            console.log(`✓ ${user.role.padEnd(10)} | ${user.email.padEnd(25)} | 密码: ${user.password}`);
        }
        console.log();

        const userByRole = {
            admin: users.find((user) => user.role === "admin") || null,
            moderators: users.filter((user) => user.role === "moderator"),
            users: users.filter((user) => user.role === "user")
        };

        // 1.0 生成并插入用户前缀数据
        const rolePrefixes = [
            { role: "admin", label: "管理员", bgColor: "#f6c343", textColor: "#1b2a3a" },
            { role: "moderator", label: "版主", bgColor: "#2f6fe4", textColor: "#ffffff" },
            { role: "sub_moderator", label: "小版主", bgColor: "#f59e0b", textColor: "#1f2937" }
        ];

        console.log("插入用户前缀数据...");
        for (const prefix of rolePrefixes) {
            const now = new Date();
            await pool.query(
                "INSERT INTO role_prefixes (role, label, bg_color, text_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                [prefix.role, prefix.label, prefix.bgColor, prefix.textColor, now, now]
            );
            console.log(`✓ ${prefix.role}`);
        }
        console.log();

        // 1.1 生成并插入模块数据
        const modules = [
            { id: uuidv4(), title: "计算机", description: "综合技术主版块", sortOrder: 1, adminId: userByRole.moderators[0]?.id || null },
            { id: uuidv4(), title: "开源", description: "开源协作与项目治理", sortOrder: 2, adminId: userByRole.moderators[1]?.id || null },
            { id: uuidv4(), title: "其它", description: "生活分享与效率提升", sortOrder: 3, adminId: userByRole.moderators[2]?.id || null },
            { id: uuidv4(), title: "前端", description: "前端工程实践", sortOrder: 4, adminId: null },
            { id: uuidv4(), title: "后端", description: "后端架构与服务治理", sortOrder: 5, adminId: null },
            { id: uuidv4(), title: "数据库", description: "数据库与存储系统", sortOrder: 6, adminId: null },
            { id: uuidv4(), title: "算法", description: "算法模型与优化", sortOrder: 7, adminId: null },
            { id: uuidv4(), title: "AI", description: "人工智能专题", sortOrder: 8, adminId: null },
            { id: uuidv4(), title: "运维", description: "运维与平台工程", sortOrder: 9, adminId: null }
        ];

        console.log("插入模块数据...");
        for (const moduleItem of modules) {
            const now = new Date();
                const moduleTitle = String(moduleItem.title || "").slice(0, 6);
                await pool.query(
                    "INSERT INTO modules (id, title, description, sort_order, admin_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [moduleItem.id, moduleTitle, moduleItem.description, moduleItem.sortOrder, moduleItem.adminId, now, now]
                );
                console.log(`✓ ${moduleTitle}`);
        }
        console.log();

        const moduleMap = Object.fromEntries(modules.map((item) => [String(item.title || "").slice(0, 6), item.id]));

        // 1.1.1 生成并插入版块数据（版主）
        const boardAdmins = users.filter((user) => user.role === "user");
        const boards = [
            {
                id: uuidv4(),
                name: "前端生态",
                description: "聚焦前端技术与工程实践",
                adminId: boardAdmins[0]?.id,
                moduleId: moduleMap["前端"]
            },
            {
                id: uuidv4(),
                name: "数据库工程",
                description: "数据库优化与工程落地经验分享",
                adminId: boardAdmins[1]?.id,
                moduleId: moduleMap["数据库"]
            },
            {
                id: uuidv4(),
                name: "智能系统",
                description: "AI 与系统优化专题",
                adminId: boardAdmins[2]?.id,
                moduleId: moduleMap["AI"]
            },
            {
                id: uuidv4(),
                name: "开源协作",
                description: "开源项目协作与社区建设",
                adminId: boardAdmins[3]?.id,
                moduleId: moduleMap["开源"]
            },
            {
                id: uuidv4(),
                name: "生活札记",
                description: "记录生活灵感与成长感悟",
                adminId: boardAdmins[4]?.id,
                moduleId: moduleMap["其它"]
            },
            {
                id: uuidv4(),
                name: "效率小技巧",
                description: "效率工具与个人成长经验",
                adminId: boardAdmins[5]?.id,
                moduleId: moduleMap["其它"]
            },
            {
                id: uuidv4(),
                name: "后端架构",
                description: "服务治理、网关与中间件",
                adminId: boardAdmins[6]?.id,
                moduleId: moduleMap["后端"]
            },
            {
                id: uuidv4(),
                name: "接口设计",
                description: "API 设计与演进策略",
                adminId: boardAdmins[7]?.id,
                moduleId: moduleMap["后端"]
            },
            {
                id: uuidv4(),
                name: "前端性能",
                description: "渲染优化与交互性能",
                adminId: boardAdmins[8]?.id,
                moduleId: moduleMap["前端"]
            },
            {
                id: uuidv4(),
                name: "工程化",
                description: "构建、发布与质量门禁",
                adminId: boardAdmins[9]?.id,
                moduleId: moduleMap["前端"]
            },
            {
                id: uuidv4(),
                name: "SQL优化",
                description: "执行计划与索引优化",
                adminId: boardAdmins[10]?.id,
                moduleId: moduleMap["数据库"]
            },
            {
                id: uuidv4(),
                name: "分布式库",
                description: "分片、复制与高可用",
                adminId: boardAdmins[11]?.id,
                moduleId: moduleMap["数据库"]
            },
            {
                id: uuidv4(),
                name: "机器学习",
                description: "模型训练与推理实践",
                adminId: boardAdmins[12]?.id,
                moduleId: moduleMap["AI"]
            },
            {
                id: uuidv4(),
                name: "AIOps",
                description: "智能监控与告警治理",
                adminId: boardAdmins[13]?.id,
                moduleId: moduleMap["运维"]
            },
            {
                id: uuidv4(),
                name: "容器平台",
                description: "容器编排与平台落地",
                adminId: boardAdmins[14]?.id,
                moduleId: moduleMap["运维"]
            },
            {
                id: uuidv4(),
                name: "图算法",
                description: "图计算与路径优化",
                adminId: boardAdmins[15]?.id,
                moduleId: moduleMap["算法"]
            },
            {
                id: uuidv4(),
                name: "推荐系统",
                description: "召回排序与特征工程",
                adminId: boardAdmins[16]?.id,
                moduleId: moduleMap["算法"]
            },
            {
                id: uuidv4(),
                name: "社区治理",
                description: "开源社区规范与协作",
                adminId: boardAdmins[17]?.id,
                moduleId: moduleMap["开源"]
            },
            {
                id: uuidv4(),
                name: "项目发布",
                description: "开源项目发布与维护",
                adminId: boardAdmins[18]?.id,
                moduleId: moduleMap["开源"]
            }
        ].filter((board) => board.adminId);

        console.log("插入版块数据...");
        for (const board of boards) {
            const now = new Date();
                const boardName = String(board.name || "").slice(0, 6);
                await pool.query(
                    "INSERT INTO boards (id, name, description, admin_id, module_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [board.id, boardName, board.description, board.adminId, board.moduleId, now, now]
                );
                console.log(`✓ ${boardName}`);
        }
        await pool.query(
            "UPDATE users SET role = 'sub_moderator' WHERE role = 'user' AND id IN (SELECT admin_id FROM boards WHERE admin_id IS NOT NULL)"
        );
        console.log();

        // 1.2 生成并插入标签数据
        const baseTags = ["算法", "前端", "后端", "数据库", "AI", "开源"];
        const extraTags = Array.from({ length: 100 }, (_, index) => `Tag${String(index + 1).padStart(3, "0")}`);
        const tagNames = [...baseTags, ...extraTags];

        console.log("插入标签数据...");
        for (let i = 0; i < tagNames.length; i += 1) {
            const now = new Date();
            await pool.query(
                "INSERT INTO thread_tags (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                [uuidv4(), tagNames[i], i + 1, now, now]
            );
            console.log(`✓ ${tagNames[i]}`);
        }
        console.log();

        // 1.3 生成并插入公告数据
        const announcements = [
            "近期上线学术检索与主题订阅功能",
            "新增计算机视觉专题板块，欢迎投稿",
            "夜间维护时间调整为 02:00 - 03:00"
        ];

        console.log("插入公告数据...");
        for (let i = 0; i < announcements.length; i += 1) {
            const now = new Date();
            await pool.query(
                "INSERT INTO announcements (id, content, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                [uuidv4(), announcements[i], i + 1, now, now]
            );
            console.log(`✓ ${announcements[i]}`);
        }
        console.log();

        // 2. 生成并插入测试帖子数据
        const threads = [
            {
                id: uuidv4(),
                title: "深度学习模型在编译优化中的应用",
                summary: "从 LLVM Pass 角度讨论模型辅助优化的可行性，探讨如何利用深度学习技术改进编译器性能",
                content: "<p>这里是正文内容示例：从模型结构、训练数据到优化评估体系，逐步展开讨论</p>",
                status: "published",
                authorId: users[1].id, // 版主
                authorEmail: users[1].email,
                tags: JSON.stringify(["AI", "后端", "算法"]),
                boardId: pickBoardIdByTags(["AI", "后端", "算法"], boards),
                viewCount: 320
            },
            {
                id: uuidv4(),
                title: "前端可视化：大规模图渲染的性能方案",
                summary: "对比 Canvas/WebGL/WebGPU 的实践心得，分享在处理百万节点级别图表时的优化技巧",
                content: "<p>这里是正文内容示例：分层渲染、缓存策略与GPU调度经验分享</p>",
                status: "published",
                authorId: users[2].id, // Alice
                authorEmail: users[2].email,
                tags: JSON.stringify(["前端", "算法"]),
                boardId: pickBoardIdByTags(["前端", "算法"], boards),
                viewCount: 540
            },
            {
                id: uuidv4(),
                title: "数据库冷热分层策略在高校科研平台的落地",
                summary: "混合存储与分区索引的实战笔记，介绍如何在教育场景下实现高效的数据存储方案",
                content: "<p>这里是正文内容示例：冷热分层、归档策略与索引优化</p>",
                status: "published",
                authorId: users[1].id, // 版主
                authorEmail: users[1].email,
                tags: JSON.stringify(["数据库", "后端"]),
                boardId: pickBoardIdByTags(["数据库", "后端"], boards),
                viewCount: 410
            },
            {
                id: uuidv4(),
                title: "版主小江：可视化交互设计的可用性评测",
                summary: "从用户研究到量化指标，梳理可用性评测的方法与常见踩坑点",
                content: "<p>这里是正文内容示例：可用性测试流程、指标与改进建议</p>",
                status: "published",
                authorId: users[1].id,
                authorEmail: users[1].email,
                tags: JSON.stringify(["前端", "用户体验"]),
                boardId: pickBoardIdByTags(["前端", "用户体验"], boards),
                viewCount: 680
            },
            {
                id: uuidv4(),
                title: "版主小江：前端工程化提效实践",
                summary: "围绕构建速度、质量门禁与发布流程，分享一线工程化经验",
                content: "<p>这里是正文内容示例：构建优化、lint/单测与发布流程</p>",
                status: "published",
                authorId: users[1].id,
                authorEmail: users[1].email,
                tags: JSON.stringify(["前端", "工程化"]),
                boardId: pickBoardIdByTags(["前端", "工程化"], boards),
                viewCount: 520
            },
            {
                id: uuidv4(),
                title: "微服务架构下的分布式事务处理",
                summary: "分享 Saga 模式和 TCC 模式的实战经验，探讨在复杂业务场景下如何保证数据一致性",
                content: "<p>这里是正文内容示例：Saga/TCC的优缺点对比与场景建议</p>",
                status: "published",
                authorId: users[3].id, // Bob
                authorEmail: users[3].email,
                tags: JSON.stringify(["后端", "数据库"]),
                boardId: pickBoardIdByTags(["后端", "数据库"], boards),
                viewCount: 220
            },
            {
                id: uuidv4(),
                title: "开源项目维护心得：从零到千星",
                summary: "作为开源项目维护者的经验分享，包括社区运营、代码审查、版本发布等方面的实践",
                content: "<p>这里是正文内容示例：社区沟通、issue管理与版本发布节奏</p>",
                status: "published",
                authorId: users[0].id, // 管理员
                authorEmail: users[0].email,
                tags: JSON.stringify(["开源"]),
                boardId: pickBoardIdByTags(["开源"], boards),
                viewCount: 860
            },
            {
                id: uuidv4(),
                title: "React 18 并发渲染实战指南",
                summary: "深入解析 React 18 的并发特性，包括 useTransition、useDeferredValue 等新 Hooks 的使用场景",
                content: "<p>这里是正文内容示例：并发渲染与性能优化</p>",
                status: "published",
                authorId: users[2].id, // Alice
                authorEmail: users[2].email,
                tags: JSON.stringify(["前端"]),
                boardId: pickBoardIdByTags(["前端"], boards),
                viewCount: 760
            },
            {
                id: uuidv4(),
                title: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
                summary: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
                content: "<p>固定长度标题与摘要测试</p>",
                status: "published",
                authorId: users[0].id, // 管理员
                authorEmail: users[0].email,
                tags: JSON.stringify(["算法", "前端"]),
                boardId: pickBoardIdByTags(["算法", "前端"], boards),
                viewCount: 120
            }
        ];

        const threadIdSet = new Set();
        for (let i = 0; i < threads.length; i += 1) {
            threads[i].id = await generateUniqueThreadId(pool, threadIdSet);
        }

        const threadStart = new Date();
        threadStart.setDate(threadStart.getDate() - 420);
        const threadEnd = new Date();
        const extraThreadCount = 120;
        for (let i = 0; i < extraThreadCount; i += 1) {
            const num = String(i + 1).padStart(3, "0");
            const createdAt = randomDateBetween(threadStart, threadEnd);
            const tagCount = randomInt(1, 3);
            const tags = pickRandomTags(tagNames, tagCount);
            const author = pickRandom(users);
            threads.push({
                id: await generateUniqueThreadId(pool, threadIdSet),
                title: `测试帖子 ${num}：${pickRandom(baseTags)} 专题`,
                summary: `这是第 ${num} 条测试帖子摘要，用于覆盖多时间段与多标签的热门排序规则`,
                content: `<p>测试内容 ${num}：用于校验热门排序和时间过滤逻辑</p>`,
                status: "published",
                authorId: author.id,
                authorEmail: author.email,
                tags: JSON.stringify(tags),
                boardId: pickBoardIdByTags(tags, boards),
                viewCount: randomInt(0, 5000),
                createdAt
            });
        }

        const rangeConfigs = [
            { key: "day", label: "一天内", count: 6 },
            { key: "week", label: "一周内", count: 6 },
            { key: "month", label: "一月内", count: 6 },
            { key: "year", label: "一年内", count: 6 }
        ];

        for (const range of rangeConfigs) {
            const { start, end } = getRangeWindow(range.key);
            for (let i = 0; i < range.count; i += 1) {
                const num = String(i + 1).padStart(2, "0");
                const createdAt = randomDateBetween(start, end);
                const tags = pickRandomTags(tagNames, randomInt(1, 3));
                const author = pickRandom(users);
                threads.push({
                    id: await generateUniqueThreadId(pool, threadIdSet),
                    title: `${range.label} 热门测试 ${num}`,
                    summary: `${range.label}区间内的测试帖子，用于验证热门区间筛选`,
                    content: `<p>${range.label} 区间内容示例</p>`,
                    status: "published",
                    authorId: author.id,
                    authorEmail: author.email,
                    tags: JSON.stringify(tags),
                    boardId: pickBoardIdByTags(tags, boards),
                    viewCount: randomInt(200, 8000),
                    createdAt
                });
            }
        }

        const boardThreadAuthors = users.filter((user) => user.role !== "admin");
        for (let index = 0; index < boards.length; index += 1) {
            const board = boards[index];
            const author = boardThreadAuthors[index % boardThreadAuthors.length];
            threads.push({
                id: await generateUniqueThreadId(pool, threadIdSet),
                title: `${board.name} 专题帖`,
                summary: `${board.name} 小版块基础示例帖子，确保每个小版块都有帖子数据`,
                content: `<p>${board.name} 小版块示例内容</p>`,
                status: "published",
                authorId: author.id,
                authorEmail: author.email,
                tags: JSON.stringify(["前端"]),
                boardId: board.id,
                viewCount: randomInt(80, 1200),
                createdAt: randomDateBetween(getRangeWindow("day").start, getRangeWindow("day").end)
            });
        }

        console.log("插入帖子数据...");
        for (const thread of threads) {
            const createdAt = thread.createdAt || new Date();
            const publishedAt = thread.status === "published" ? createdAt : null;
            const title = String(thread.title || "").slice(0, 50);
            const summary = String(thread.summary || "").slice(0, 100);
            await pool.query(
                "INSERT INTO threads (id, title, summary, content, status, published_at, author_id, author_email, tags, board_id, view_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    thread.id,
                    title,
                    summary,
                    thread.content,
                    thread.status,
                    publishedAt,
                    thread.authorId,
                    thread.authorEmail,
                    thread.tags,
                    thread.boardId,
                    Number(thread.viewCount || 0),
                    createdAt,
                    createdAt
                ]
            );
            console.log(`✓ ${thread.id} | ${title}`);
        }
        console.log();

        // 3. 生成并插入测试评论数据
        const comments = [
            {
                id: uuidv4(),
                threadId: threads[0].id,
                authorId: users[2].id,
                authorName: users[2].nickname,
                content: "能否分享一下训练数据的构成？我在做类似的项目，正在考虑数据集的设计"
            },
            {
                id: uuidv4(),
                threadId: threads[0].id,
                authorId: users[3].id,
                authorName: users[3].nickname,
                content: "LLVM Pass 的优化效果评估方法有什么建议吗？"
            },
            {
                id: uuidv4(),
                threadId: threads[1].id,
                authorId: users[1].id,
                authorName: users[1].nickname,
                content: "WebGPU 的内存管理成本如何？在移动端的兼容性怎么样？"
            },
            {
                id: uuidv4(),
                threadId: threads[1].id,
                authorId: users[0].id,
                authorName: users[0].nickname,
                content: "很有价值的分享！建议补充一下具体的性能测试数据对比"
            },
            {
                id: uuidv4(),
                threadId: threads[2].id,
                authorId: users[3].id,
                authorName: users[3].nickname,
                content: "冷热数据的分界线是如何确定的？有没有自动化的策略？"
            },
            {
                id: uuidv4(),
                threadId: threads[3].id,
                authorId: users[2].id,
                authorName: users[2].nickname,
                content: "Saga 模式在处理长事务时确实很有用，不过回滚的复杂度也不容小觑"
            },
            {
                id: uuidv4(),
                threadId: threads[4].id,
                authorId: users[1].id,
                authorName: users[1].nickname,
                content: "感谢分享！作为开源新手受益匪浅，请问如何处理来自社区的批评和负面反馈？"
            },
            {
                id: uuidv4(),
                threadId: threads[4].id,
                authorId: users[2].id,
                authorName: users[2].nickname,
                content: "代码审查部分写得很详细，学习了！"
            },
            {
                id: uuidv4(),
                threadId: threads[5].id,
                authorId: users[3].id,
                authorName: users[3].nickname,
                content: "useTransition 在大型表单场景下的效果确实明显，性能提升很大"
            }
        ];

        const extraXiaojiangComments = [];
        const nonModeratorUsers = users.filter((user) => user.id !== users[1].id);
        for (let i = 0; i < 12; i += 1) {
            const author = pickRandom(nonModeratorUsers);
            const id = uuidv4();
            comments.push({
                id,
                threadId: threads[0].id,
                authorId: author.id,
                authorName: author.nickname,
                content: `补充讨论 ${String(i + 1).padStart(2, "0")}：针对版主小江的主题进行深入交流`
            });
            extraXiaojiangComments.push(id);
        }

        const extraCommentCount = 220;
        for (let i = 0; i < extraCommentCount; i += 1) {
            const thread = pickRandom(threads);
            const author = pickRandom(users);
            const threadCreatedAt = thread.createdAt || new Date();
            const createdAt = randomDateBetween(threadCreatedAt, new Date());
            comments.push({
                id: uuidv4(),
                threadId: thread.id,
                authorId: author.id,
                authorName: author.nickname,
                content: `测试评论 ${String(i + 1).padStart(3, "0")}：用于构造评论数量与热度`,
                createdAt
            });
        }

        console.log("插入评论数据...");
        for (const comment of comments) {
            const createdAt = comment.createdAt || new Date();
            await pool.query(
                "INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                [comment.id, comment.threadId, comment.authorId, comment.authorName, comment.content, createdAt]
            );
            console.log(`✓ ${comment.authorName} 在 ${comment.threadId} 下评论`);
        }
        console.log();

        // 4. 生成并插入回复数据
        const replies = [
            {
                id: uuidv4(),
                threadId: comments[0].threadId,
                commentId: comments[0].id,
                authorId: users[1].id,
                authorName: users[1].nickname,
                replyToName: comments[0].authorName,
                content: "训练数据主要来自公开编译优化任务，后续会整理一个数据集列表"
            },
            {
                id: uuidv4(),
                threadId: comments[0].threadId,
                commentId: comments[0].id,
                authorId: users[0].id,
                authorName: users[0].nickname,
                replyToName: users[1].nickname,
                content: "可以考虑加入编译器版本和硬件参数作为特征"
            },
            {
                id: uuidv4(),
                threadId: comments[2].threadId,
                commentId: comments[2].id,
                authorId: users[2].id,
                authorName: users[2].nickname,
                replyToName: comments[2].authorName,
                content: "移动端确实还有问题，我们内部做了降级方案"
            },
            {
                id: uuidv4(),
                threadId: comments[6].threadId,
                commentId: comments[6].id,
                authorId: users[0].id,
                authorName: users[0].nickname,
                replyToName: comments[6].authorName,
                content: "负面反馈会整理成 FAQ 和 roadmap，保持透明很重要"
            }
        ];

        console.log("插入回复数据...");
        for (const reply of replies) {
            const now = new Date();
            await pool.query(
                "INSERT INTO comment_replies (id, thread_id, comment_id, author_id, author_name, reply_to_name, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                [reply.id, reply.threadId, reply.commentId, reply.authorId, reply.authorName, reply.replyToName, reply.content, now]
            );
            console.log(`✓ ${reply.authorName} 回复评论 ${reply.commentId}`);
        }
        console.log();

        // 5. 生成并插入点赞数据
        const commentLikes = [
            { commentId: comments[0].id, userId: users[0].id },
            { commentId: comments[0].id, userId: users[1].id },
            { commentId: comments[1].id, userId: users[2].id },
            { commentId: comments[3].id, userId: users[3].id },
            { commentId: comments[4].id, userId: users[1].id }
        ];
        extraXiaojiangComments.slice(0, 6).forEach((commentId, index) => {
            const firstUser = users[index % users.length];
            const secondUser = users[(index + 2) % users.length];
            commentLikes.push({ commentId, userId: firstUser.id });
            commentLikes.push({ commentId, userId: secondUser.id });
        });
        const replyLikes = [
            { replyId: replies[0].id, userId: users[2].id },
            { replyId: replies[1].id, userId: users[3].id },
            { replyId: replies[2].id, userId: users[0].id }
        ];
        const threadLikes = [];
        for (const thread of threads) {
            const likeTotal = randomInt(0, 12);
            const likeUsers = pickRandomTags(users, Math.min(likeTotal, users.length));
            for (const user of likeUsers) {
                threadLikes.push({ threadId: thread.id, userId: user.id });
            }
        }

        console.log("插入点赞数据...");
        for (const like of commentLikes) {
            const now = new Date();
            await pool.query(
                "INSERT INTO comment_likes (id, comment_id, user_id, created_at) VALUES (?, ?, ?, ?)",
                [uuidv4(), like.commentId, like.userId, now]
            );
        }
        for (const like of replyLikes) {
            const now = new Date();
            await pool.query(
                "INSERT INTO reply_likes (id, reply_id, user_id, created_at) VALUES (?, ?, ?, ?)",
                [uuidv4(), like.replyId, like.userId, now]
            );
        }
        for (const like of threadLikes) {
            const now = new Date();
            await pool.query(
                "INSERT INTO thread_likes (id, thread_id, user_id, created_at) VALUES (?, ?, ?, ?)",
                [uuidv4(), like.threadId, like.userId, now]
            );
        }
        console.log("✓ 点赞数据插入完成\n");

        console.log("=== 测试数据插入完成 ===\n");
        console.log("测试账号汇总：");
        console.log("┌─────────────┬──────────────────────────┬──────────────┬────────────────┐");
        console.log("│ 角色        │ 邮箱                     │ 密码         │ 昵称           │");
        console.log("├─────────────┼──────────────────────────┼──────────────┼────────────────┤");
        for (const user of users) {
            console.log(
                `│ ${user.role.padEnd(11)} │ ${user.email.padEnd(24)} │ ${user.password.padEnd(12)} │ ${user.nickname.padEnd(14)} │`
            );
        }
        console.log("└─────────────┴──────────────────────────┴──────────────┴────────────────┘");
        console.log(`\n✓ 插入了 ${users.length} 个用户`);
        console.log(`✓ 插入了 ${modules.length} 个模块`);
        console.log(`✓ 插入了 ${tagNames.length} 个标签`);
        console.log(`✓ 插入了 ${announcements.length} 条公告`);
        console.log(`✓ 插入了 ${threads.length} 个帖子`);
        console.log(`✓ 插入了 ${comments.length} 条评论\n`);
        console.log(`✓ 插入了 ${replies.length} 条回复`);
        console.log(`✓ 插入了 ${commentLikes.length + replyLikes.length + threadLikes.length} 条点赞\n`);

    } catch (error) {
        console.error("❌ 插入数据时出错:", error.message);
        throw error;
    } finally {
        // 关闭数据库连接
        await pool.end();
    }
}

main().catch(console.error);
