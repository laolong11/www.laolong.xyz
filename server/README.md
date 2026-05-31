# Jiangshi Forum Server

## Run

```bash
npm install
npm run dev
```

## Environment

Create a local `server/.env` file to configure runtime settings. Do not commit this file or include actual secret values in the repository.

The server reads these variables:

- `PORT` - server HTTP port.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` - MySQL connection settings.
- `JWT_SECRET`, `JWT_EXPIRES_IN` - token signing and expiration.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` - email transport settings.
- `SITE_TITLE`, `SITE_LOGO_URL` - site display metadata.
- `API_DELAY_MS`, `TRASH_RETENTION_DAYS`, `TRASH_CLEANUP_INTERVAL_MS`, `CAPTCHA_CLEANUP_INTERVAL_MS`, `EMAIL_CODE_CLEANUP_INTERVAL_MS`, `OSS_TEMP_CLEANUP_INTERVAL_MS` - runtime timing and cleanup configuration.
- `OSS_BUCKET`, `OSS_ALLOWED_BUCKETS`, `OSS_REGION`, `OSS_ACCESS_KEY_ID`, `OSS_ACCESS_KEY_SECRET`, `OSS_ENDPOINT`, `OSS_PUBLIC_BASE_URL` - OSS object storage settings.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NICKNAME` - optional admin bootstrap defaults.

## Endpoints

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/profile`
- `GET /api/threads`
- `GET /api/threads/:id`
- `POST /api/threads/:id/comments`

## WebSocket

- `ws://localhost:3000/ws`
