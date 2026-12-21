import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { ApiError } from '../middleware/error.js';
import { requireUser } from '../middleware/auth.js';
import { Project, Room, Upload } from '../models/index.js';
import { storage, fileUrl } from '../storage/index.js';
import { analyzeFloorplan } from '../services/floorplan.js';

// SCRUM-131: floor-plan image upload -> storage -> floor-plan service -> Room Model
const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
    cb(new ApiError(415, 'unsupported_image', `Unsupported image type "${file.mimetype}". Use JPEG, PNG, WebP or HEIC`));
  },
});

// multer errors -> the shared error format
function receiveImage(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(413, 'file_too_large', `Image is larger than ${config.maxUploadMb} MB`));
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(new ApiError(400, 'upload_error', 'Send exactly one file in the "image" field'));
    }
    return next(new ApiError(400, 'upload_error', err.message));
  });
}

function parseWallLength(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value > 100) {
    throw new ApiError(422, 'validation_error', 'Invalid data', [
      { field: 'wallLengthM', message: 'wallLengthM must be a positive number of metres (max 100)' },
    ]);
  }
  return value;
}

// Uses an existing project (projectId) or creates a new floor-plan project.
// Project CRUD belongs to SCRUM-130; this only does what the upload flow needs.
async function findOrCreateProject(req) {
  const { projectId, projectName } = req.body;
  if (projectId) {
    if (!mongoose.isValidObjectId(projectId)) throw new ApiError(400, 'invalid_id', 'Invalid projectId');
    const project = await Project.findOne({ _id: projectId, owner: req.user.id });
    if (!project) throw new ApiError(404, 'not_found', 'Project not found');
    if (project.source !== 'floorplan') {
      throw new ApiError(409, 'wrong_project_source', 'This project was not created from a floor plan');
    }
    if (project.status === 'processing') {
      throw new ApiError(409, 'already_processing', 'A floor plan is already being processed for this project');
    }
    return project;
  }
  return Project.create({
    owner: req.user.id,
    name: (projectName && String(projectName).trim()) || 'Floor plan',
    source: 'floorplan',
    status: 'pending',
  });
}

function schemaVersionOf(model) {
  return String(model.schemaVersion ?? model.schema_version ?? model.version ?? 'unknown');
}

function uploadJson(req, doc) {
  const u = doc.toObject();
  return { ...u, url: fileUrl(req, u.storageKey) };
}

function projectJson(doc) {
  const p = doc.toObject();
  return { id: p._id, name: p.name, source: p.source, status: p.status, error: p.error, updatedAt: p.updatedAt };
}

const router = Router();

/**
 * POST /uploads/floorplan  (multipart/form-data)
 *   image        required  JPEG / PNG / WebP / HEIC, max MAX_UPLOAD_MB
 *   wallLengthM  optional  length of one wall in metres (real scale)
 *   projectId    optional  existing floor-plan project; omitted = create a new one
 *   projectName  optional  name for the new project
 *
 * 201 -> { project, upload, room }
 *   project.status "ready"  -> room holds the Room Model
 *   project.status "failed" -> room is null, project.error says why (image is kept, upload again to retry)
 */
router.post('/floorplan', requireUser, receiveImage, async (req, res, next) => {
  try {
    if (!req.file) {
      throw new ApiError(422, 'image_required', 'Send an image file in the "image" field');
    }
    const wallLengthM = parseWallLength(req.body.wallLengthM);
    const project = await findOrCreateProject(req);

    // 1) store the image
    const now = new Date();
    const ext = IMAGE_TYPES[req.file.mimetype];
    const key = `floorplans/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
    await storage.save(key, req.file.buffer);

    let uploadDoc;
    try {
      uploadDoc = await Upload.create({
        project: project._id,
        owner: req.user.id,
        kind: 'floorplan',
        storageKey: key,
        url: `/files/${key}`,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        wallLengthM,
      });
    } catch (err) {
      await storage.remove(key).catch(() => {});
      throw err;
    }

    // 2) pending -> processing
    project.status = 'processing';
    project.error = null;
    await project.save();

    // 3) send to the floor-plan service and save the Room Model
    // (synchronous for the MVP; the background queue is the sprint-4 task)
    let room = null;
    try {
      const model = await analyzeFloorplan({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        filename: req.file.originalname || `floorplan.${ext}`,
        wallLengthM,
      });
      room = await Room.findOneAndUpdate(
        { project: project._id },
        { project: project._id, schemaVersion: schemaVersionOf(model), model },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      project.status = 'ready';
      project.error = null;
    } catch (err) {
      console.error(`[uploads] floor plan for project ${project._id} failed: ${err.message}`);
      project.status = 'failed';
      project.error = err.message;
    }
    await project.save();

    res.status(201).json({
      project: projectJson(project),
      upload: uploadJson(req, uploadDoc),
      room: room ? room.toObject() : null,
    });
  } catch (err) {
    next(err);
  }
});

// GET /uploads/:id -> upload metadata (owner only)
router.get('/:id', requireUser, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'invalid_id', 'Invalid id');
    const doc = await Upload.findOne({ _id: req.params.id, owner: req.user.id });
    if (!doc) throw new ApiError(404, 'not_found', 'Upload not found');
    res.json(uploadJson(req, doc));
  } catch (err) {
    next(err);
  }
});

export default router;
