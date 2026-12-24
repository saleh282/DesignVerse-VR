# DesignVerse API (backend)

Node.js + Express + MongoDB (Mongoose).

## Run everything (recommended)

From the **repository root**:

```bash
docker compose up -d --build
curl http://localhost:8000/health   # API
curl http://localhost:8001/health   # dummy floor-plan service
curl http://localhost:8002/health   # design suggestions service
```

The dummy floor-plan service returns an example from `shared/room-model/`.
Pick the file with `ROOM_MODEL_EXAMPLE_FILE` (path inside `shared/room-model/`), for example in a root `.env`:

```
ROOM_MODEL_EXAMPLE_FILE=examples/apartment.json
```

Phones and the headset on the same Wi-Fi reach the API at `http://<laptop-ip>:8000`.

## Run the API alone (development)

```bash
cd backend
cp .env.example .env      # point MONGO_URI at a running MongoDB
npm install
npm run dev
```

## Build for the Oracle server (ARM)

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t designverse-api ./backend
```

## Error format

Every error uses the same shape as the suggestions service contract:

```json
{ "detail": { "code": "not_found", "message": "Route GET /x not found", "errors": [] } }
```

## Database design (MongoDB)

| Collection | Fields | Notes |
|---|---|---|
| `users` | name, email (unique), passwordHash, language (`ar`/`en`), role (`user`/`admin`), timestamps | Phase 2 adds company / designer / customer roles |
| `projects` | owner → users, name, source, status, error, timestamps | `source`: `floorplan` (scenario 1), `empty_scan` (scenario 2), `furnished_scan` (scenario 3). `status`: `pending` → `processing` → `ready` / `failed` |
| `rooms` | project → projects (unique), schemaVersion, model, timestamps | One Room Model per project, stored as JSON. |
| `uploads` | project → projects, owner → users, kind, storageKey, url, mimeType, sizeBytes, wallLengthM, timestamps | Floor-plan photos; `wallLengthM` is the wall length the user enters for real scale |

Planned: `pairings` (headset 6-character code, 10-minute expiry) in week 5.

## Projects API

| Method | Path | Purpose |
|---|---|---|
| POST | `/projects` | Create a project |
| GET | `/projects` | List projects |
| GET | `/projects/:id` | Read a project |
| PATCH | `/projects/:id` | Update the project name |
| DELETE | `/projects/:id` | Delete a project and its associated room and uploads |

Create a project with `{ "name": "Living Room", "source": "floorplan" }`. Supported sources are `floorplan`, `empty_scan`, and `furnished_scan`. Update the name with `{ "name": "Updated Living Room" }`.

## Rooms

| Method | Path | Purpose |
|---|---|---|
| GET | `/projects/:projectId/room` | Read the room model |
| POST | `/projects/:projectId/room` | Create the room model |
| PUT | `/projects/:projectId/room` | Replace its `schemaVersion` and `model` |

POST and PUT accept `{ "schemaVersion": "1.0.0", "model": {} }`. The API currently checks the basic JSON shape. Each record holds the complete model supplied by the caller.

## Floor-plan upload (SCRUM-131)

`POST /uploads/floorplan` (multipart/form-data)

| Field | | |
|---|---|---|
| `image` | required | JPEG / PNG / WebP / HEIC, max 15 MB (`MAX_UPLOAD_MB`) |
| `wallLengthM` | optional | length of one wall in metres, for real scale |
| `projectId` | optional | existing floor-plan project; leave it out to create a new project |
| `projectName` | optional | name of the new project |

Flow: save the image in storage → save an `uploads` document → project `processing` → send the image to the floor-plan service `POST /floorplan` → save the Room Model in `rooms` → project `ready` (or `failed` with `error`).

Response `201`:

```json
{
  "project": { "id": "...", "status": "ready", "error": null, "...": "..." },
  "upload":  { "_id": "...", "storageKey": "floorplans/2026/12/<uuid>.jpg", "url": "http://<host>:8000/files/floorplans/2026/12/<uuid>.jpg", "wallLengthM": 4.2, "...": "..." },
  "room":    { "project": "...", "schemaVersion": "1.2.0", "model": { } }
}
```

If the AI service fails, the response is still `201` with `project.status = "failed"`, `project.error` set and `room = null`; upload again with the same `projectId` to retry. Validation errors use the shared error format (`422 image_required`, `422 validation_error`, `413 file_too_large`, `415 unsupported_image`, `409 already_processing`).

Other routes: `GET /uploads/:id` (upload metadata, owner only) and `GET /files/<storageKey>` (the image).

Try it:

```bash
curl -F image=@plan.jpg -F wallLengthM=4.2 -F projectName="My flat" http://localhost:8000/uploads/floorplan
```

**Storage.** `STORAGE_DRIVER=local` writes to `UPLOAD_DIR` (in Docker: the `uploads-data` volume at `/data/uploads`). All storage code is in `src/storage/`; another driver (S3, Oracle Object Storage) can be added there without changing the routes. Set `PUBLIC_BASE_URL` on the server so image links use the public address.

**Auth hook (SCRUM-130).** Upload routes use `requireUser` in `src/middleware/auth.js`, which only needs `req.user.id`. The auth middleware should set `req.user` before the routes. Until then, `DEV_AUTH=true` (the docker compose default) runs requests as a shared dev user, or as the user in the `X-User-Id` header. **Set `DEV_AUTH=false` on the public server.**

Processing is synchronous for the MVP (the dummy answers in ~1.5 s). The background queue + job status endpoint is the sprint-4 task.

## Dummy floor-plan service

`services/floorplan-dummy/` — `POST /floorplan` (multipart: `image`, optional `wallLengthM`) returns an example Room Model. Same request and response shape the real model service will use, so it can be swapped without changing the API.

## Status

- [x] Skeleton, health endpoint, error format, DB models (SCRUM-121)
- [x] Dummy floor-plan service + Docker (SCRUM-122)
- [x] Image upload storage + connect to `/floorplan` + Docker Compose volume (SCRUM-131)
- [ ] Auth + Projects + Rooms (SCRUM-130)

## Future Plan

- Review authentication requirements for Projects and Rooms with the backend team.
- Confirm user access requirements for project and room data.
- Document the agreed behavior before the next release.
