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
| `rooms` | project → projects (unique), schemaVersion, model, timestamps | `model` is the Room Model JSON stored as-is, validated against `shared/room-model/` before saving |
| `uploads` | project → projects, owner → users, kind, storageKey, url, mimeType, sizeBytes, wallLengthM, timestamps | Floor-plan photos; `wallLengthM` is the wall length the user enters for real scale |

Planned: `pairings` (headset 6-character code, 10-minute expiry) in week 5.

## Dummy floor-plan service

`services/floorplan-dummy/` — `POST /floorplan` (multipart: `image`, optional `wallLengthM`) returns an example Room Model. Same request and response shape the real model service will use, so it can be swapped without changing the API.

## Status

- [x] Skeleton, health endpoint, error format, DB models (SCRUM-121)
- [x] Dummy floor-plan service + Docker (SCRUM-122)
- [ ] Image upload + connect to `/floorplan` (SCRUM-131)
- [ ] Auth + Projects + Rooms (SCRUM-130)
