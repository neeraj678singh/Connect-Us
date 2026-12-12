# Group chat, media sharing and calls

No new npm packages.

## Run it
```
cd server && npm run db:migrate   # applies 004_media_attachments
npm run dev
cd ../client && npm run dev
```
Restart both after copying the files. Test with two browser profiles (or a normal and a private window).

## Optional server .env settings
```
UPLOAD_DIR=uploads          # where files are stored
MAX_UPLOAD_MB=25            # also change MAX_UPLOAD_MB in client/src/services/messaging.service.js
MAX_CALL_PARTICIPANTS=6
ICE_SERVERS=[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:YOUR_HOST:3478","username":"USER","credential":"PASSWORD"}]
```

## Before going live
- **HTTPS is required** for camera and microphone (localhost is the only exception). Opening the dev server from a phone over `http://192.168.x.x` will not allow calls.
- **TURN server:** without one, some calls between different networks will not connect. TURN credentials are sent to signed-in users, so prefer short-lived ones.
- **Uploads are on local disk.** Hosts with temporary filesystems (for example Render without a persistent disk) lose them on redeploy. To use S3 or R2, rewrite `server/src/modules/media/storage.js`.
- **One server instance only:** call state and socket delivery are held in memory.
- There is no upload rate limit, per-user storage quota or virus scanning.
- A reverse proxy must allow request bodies of at least 25 MB (nginx: `client_max_body_size 26m;`).

## Not included
Ringtone, notifications when the app is closed, screen sharing, call history.

## Existing behaviour to know about
- Newly added group members can see earlier messages and files.
- On an empty database, `db:migrate` fails because it reads `schema_migrations` before creating it. Run `psql -d YOUR_DB -f migrations/000_migration_tracking.sql`, then
  `INSERT INTO schema_migrations VALUES ('000_migration_tracking');`, then migrate.
