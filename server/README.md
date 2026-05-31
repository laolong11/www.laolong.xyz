# 后端

## 运行

```bash
npm install
npm run dev
```

## 环境变量

请在本地创建 `server/.env` 文件来配置运行时设置。不要将此文件提交到仓库，也不要在仓库中包含实际的密钥或敏感值。

服务端读取以下环境变量：

- `PORT` - 服务器 HTTP 端口。
- `DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD`、`DB_NAME` - MySQL 连接配置。
- `JWT_SECRET`、`JWT_EXPIRES_IN` - JWT 签名密钥与过期时间。
- `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS`、`MAIL_FROM` - 邮件发送配置。
- `SITE_TITLE`、`SITE_LOGO_URL` - 站点展示元信息。
- `API_DELAY_MS`、`TRASH_RETENTION_DAYS`、`TRASH_CLEANUP_INTERVAL_MS`、`CAPTCHA_CLEANUP_INTERVAL_MS`、`EMAIL_CODE_CLEANUP_INTERVAL_MS`、`OSS_TEMP_CLEANUP_INTERVAL_MS` - 运行时延迟与清理间隔配置。
- `OSS_BUCKET`、`OSS_ALLOWED_BUCKETS`、`OSS_REGION`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`、`OSS_ENDPOINT`、`OSS_PUBLIC_BASE_URL` - OSS 对象存储配置。
- `ADMIN_EMAIL`、`ADMIN_PASSWORD`、`ADMIN_NICKNAME` - 可选的管理员初始化默认值。

## 接口

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/profile`
- `GET /api/threads`
- `GET /api/threads/:id`
- `POST /api/threads/:id/comments`

## WebSocket

- `ws://localhost:3000/ws`
