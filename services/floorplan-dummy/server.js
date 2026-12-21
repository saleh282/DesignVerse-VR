// Dummy floor-plan AI service (SCRUM-122).
// POST /floorplan takes an image and returns an example Room Model,
// so mobile and the headset can work before the real model is ready.
// It keeps the same request/response shape the real service will have.
import express from 'express';
import multer from 'multer';
import fs from 'node:fs';

const PORT = Number(process.env.PORT) || 8001;
// Path to an example Room Model from shared/room-model/ (mounted into the container)
const EXAMPLE_PATH = process.env.ROOM_MODEL_EXAMPLE || '/shared/room-model/examples/floorplan.json';
const DELAY_MS = Number(process.env.FAKE_DELAY_MS) || 1500; // pretend the model takes time

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});

const app = express();

function error(res, status, code, message, errors = []) {
  return res.status(status).json({ detail: { code, message, errors } });
}

function loadExample() {
  return JSON.parse(fs.readFileSync(EXAMPLE_PATH, 'utf8'));
}

app.get('/health', (req, res) => {
  const exampleFound = fs.existsSync(EXAMPLE_PATH);
  res.status(exampleFound ? 200 : 503).json({
    status: exampleFound ? 'ok' : 'degraded',
    service: 'floorplan-dummy',
    example: EXAMPLE_PATH,
    exampleFound,
  });
});

app.post('/floorplan', (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return error(res, 413, 'file_too_large', 'Image is larger than 15 MB');
    if (err) return error(res, 400, 'upload_error', err.message);
    if (!req.file) return error(res, 422, 'image_required', 'Send an image file in the "image" field');

    const wallLengthM = req.body.wallLengthM ? Number(req.body.wallLengthM) : null;
    if (wallLengthM !== null && !(wallLengthM > 0)) {
      return error(res, 422, 'invalid_wall_length', 'wallLengthM must be a positive number (metres)');
    }

    let model;
    try {
      model = loadExample();
    } catch (e) {
      return error(res, 500, 'example_missing', `Could not read example Room Model at ${EXAMPLE_PATH}: ${e.message}`);
    }

    await new Promise((r) => setTimeout(r, DELAY_MS));
    console.log(`[floorplan] ${req.file.originalname} (${req.file.size} B) -> example Room Model`);
    res.json(model);
  });
});

app.use((req, res) => error(res, 404, 'not_found', `Route ${req.method} ${req.path} not found`));

app.listen(PORT, '0.0.0.0', () => console.log(`[floorplan-dummy] listening on :${PORT}, example: ${EXAMPLE_PATH}`));
