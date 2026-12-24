import { Router } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/error.js';
import { Project, Room } from '../models/index.js';

const router = Router({ mergeParams: true });

router.use(async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.projectId)) {
      throw new ApiError(400, 'invalid_id', 'Invalid project id');
    }
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user.id });
    if (!project) throw new ApiError(404, 'not_found', 'Project not found');
    req.project = project;
    next();
  } catch (err) { next(err); }
});

function roomJson(room) {
  return {
    id: room._id.toString(),
    projectId: room.project.toString(),
    schemaVersion: room.schemaVersion,
    model: room.model,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

function roomData(body) {
  const { schemaVersion, model } = body ?? {};
  const errors = [];
  if (typeof schemaVersion !== 'string' || !schemaVersion.trim()) {
    errors.push({ field: 'schemaVersion', message: 'Schema version is required' });
  }
  if (!model || typeof model !== 'object' || Array.isArray(model)) {
    errors.push({ field: 'model', message: 'Room model must be a JSON object' });
  }
  if (errors.length) throw new ApiError(422, 'validation_error', 'Invalid data', errors);
  return { schemaVersion: schemaVersion.trim(), model };
}

router.get('/', async (req, res, next) => {
  try {
    const room = await Room.findOne({ project: req.project._id });
    if (!room) throw new ApiError(404, 'not_found', 'Room model not found');
    res.json({ room: roomJson(room) });
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const data = roomData(req.body);
    const room = await Room.create({ project: req.project._id, ...data });
    req.project.status = 'ready';
    req.project.error = null;
    await req.project.save();
    res.status(201).json({ room: roomJson(room) });
  } catch (err) {
    if (err.code === 11000) return next(new ApiError(409, 'room_exists', 'This project already has a room model'));
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const data = roomData(req.body);
    const room = await Room.findOneAndUpdate({ project: req.project._id }, data, { new: true });
    if (!room) throw new ApiError(404, 'not_found', 'Room model not found');
    req.project.status = 'ready';
    req.project.error = null;
    await req.project.save();
    res.json({ room: roomJson(room) });
  } catch (err) { next(err); }
});

export default router;
