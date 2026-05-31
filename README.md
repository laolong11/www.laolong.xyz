# www.laolong.xyz

#### 介绍
本项目为“江大师工作小屋交流论坛”系统，包含前端 Vue 3 应用与后端 Express 服务。前端基于 Vite 构建，提供帖子中心、个人中心、消息中心、私信聊天、控制台审核等功能；后端负责用户认证、帖子与评论管理、消息通知、处罚申诉与审核流程。

#### 软件架构
- 前端：Vue 3、Vue Router、Pinia、Vite
- 后端：Node.js、Express、MySQL2、JWT、WebSocket
- 数据存储：MySQL
- 通信方式：RESTful API + WebSocket 实时推送
- 主要模块：帖子中心、个人中心、消息中心、控制台审核、用户处罚

#### 安装教程
1. 克隆仓库到本地：`git clone <仓库地址>`
2. 安装前端依赖：在项目根目录执行 `npm install`
3. 启动前端开发服务器：`npm run dev`
4. 进入 `server/` 目录并安装后端依赖：`npm install`
5. 启动后端服务：`npm run dev`
6. 访问前端页面并确保后端接口可用

#### 使用说明
1. 打开浏览器访问前端应用地址（默认 Vite 端口为 `http://localhost:5173`）
2. 注册或登录账号后，可浏览帖子、查看个人中心、发送私信、接收通知
3. 管理员登录后可访问控制台执行用户管理、内容审核与处罚申诉处理
4. 后端提供 `/api` 系列接口，支持帖子查询、评论发布、用户认证、审核管理等业务

#### 参与贡献
1. Fork 本仓库
2. 新建 `feat_xxx` 分支
3. 提交代码并推送到远程
4. 新建 Pull Request

#### 注意事项

## 1) 项目全景（先理解再改）
- 这是一个迁移中的混合架构：Vue 3 SPA 作为壳层，仍依赖大量旧静态脚本与资源。
- 前端主入口在 `src/main.js` 与 `src/App.vue`，其中 `App.vue` 会按顺序注入 legacy 脚本（jQuery/APlayer/live2d 等）。
- `vite.config.ts` 含自定义插件 `copyLegacyStaticDirs`，构建后会把 `js/`、`img/`、`banniang/`、`tinymce/` 复制到 `dist/`；新增 legacy 资源时需同步维护该列表。
- 路由使用 Hash 模式（`src/router/index.js` 的 `createWebHashHistory`），后端也做了旧路径到 `/#/...` 的重定向（`server/server.js` 中 `spaRedirects`）。

## 2) 前后端边界与数据流
- 前端 API/WS 基地址集中在 `js/app_spa.js`：`apiBase=http://localhost:3000`、`wsUrl=ws://localhost:3000/ws`。
- 页面通常复用 `createBaseData`、`sharedMethods`、`sharedComputed`（见 `js/app_spa.js`），新页面优先沿用该模式而非重复实现鉴权/主题/弹窗逻辑。
- 登录注册页示例：`src/views/LoginPage.vue`，token 存 `localStorage.token`，用户信息存 `localStorage.currentUser`。
- 后端统一挂载 `/api`（`server/server.js`），路由按领域分层：`routes/auth`、`routes/user`、`routes/threads`、`routes/system`。
- 鉴权中间件是 `server/middlewares/auth.js`（`Authorization: Bearer <token>`）；需要登录的接口必须显式加 `authRequired`。

## 3) 数据库与服务端约定
- 服务端使用 Express + MySQL2 + JWT + WS（见 `server/package.json`、`server/server.js`）。
- 数据库结构与“增量修复”都在 `server/db/init.js`：启动时自动建表、补列、补索引、补角色前缀。
- 不要手写一次性 SQL 迁移文件替代 `init.js` 既有迁移策略，除非任务明确要求。
- 用户密码使用 `bcrypt`（注册见 `server/routes/auth/register.js`，登录见 `server/routes/user/login.js`）。

## 4) 本地开发工作流（常用命令）
- 前端（仓库根目录）：`npm install` → `npm run dev`（Vite 默认 5173）。
- 前端构建验证：`npm run build` → `npm run preview`。
- 后端（`server/`）：`npm install` → `npm run dev`（Node 直接运行 `server.js`，默认 3000）。
- 测试数据：在 `server/` 执行 `npm run generate-test-data`，或导入 `server/data/test_data.sql`。

## 5) 代码改动偏好（本仓库特有）
- 保持“渐进迁移”思路：优先在 Vue 层封装与复用，不要随意改动 legacy 全局脚本加载顺序。
- 若新增静态资源引用，优先放在已有 legacy 目录并确认 Vite 构建复制逻辑覆盖。
- 新增后端接口时保持现有风格：`Router` 分文件、`try/catch + next(error)`、中文业务报错消息。
- WebSocket 事件广播通过 `req.app.get('broadcast')` / `app.set('broadcast', fn)` 体系（见 `server/server.js` 与通知相关工具）。

## 6) 提交前自检（最小集合）
- 至少分别启动前端与后端，验证登录、帖子列表或发帖链路没有被破坏。
- 若改了线程/用户相关接口，检查 `authRequired`、字段长度限制（如标题 50、摘要 100）与返回 JSON 结构是否保持兼容。