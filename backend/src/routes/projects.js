import { Router } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/error.js';
import { requireUser } from '../middleware/auth.js';
import { Project, Room, Upload } from '../models/index.js';
import { storage } from '../storage/index.js';
import roomsRouter from './rooms.js';

const router = Router();
router.use(requireUser);
router.use('/:projectId/room', roomsRouter);

function projectJson(project) {
  return {
    id: project._id.toString(),
    name: project.name,
    source: project.source,
    status: project.status,
    error: project.error,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function validId(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'invalid_id', 'Invalid project id');
}

async function ownedProject(id, owner) {
  validId(id);
  const project = await Project.findOne({ _id: id, owner });
  if (!project) throw new ApiError(404, 'not_found', 'Project not found');
  return project;
}

router.post('/', async (req, res, next) => {
  try {
    const { name, source } = req.body ?? {};
    const errors = [];
    if (typeof name !== 'string' || !name.trim()) errors.push({ field: 'name', message: 'Name is required' });
    if (!['floorplan', 'empty_scan', 'furnished_scan'].includes(source)) {
      errors.push({ field: 'source', message: 'Source must be floorplan, empty_scan or furnished_scan' });
    }
    if (errors.length) throw new ApiError(422, 'validation_error', 'Invalid data', errors);
    const project = await Project.create({ owner: req.user.id, name: name.trim(), source });
    res.status(201).json({ project: projectJson(project) });
  } catch (err) { next(err); }
});

router.get('/', async (req, res, next) => {
  try {
    const projects = await Project.find({ owner: req.user.id }).sort({ updatedAt: -1 });
    res.json({ projects: projects.map(projectJson) });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const project = await ownedProject(req.params.id, req.user.id);
    res.json({ project: projectJson(project) });
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const project = await ownedProject(req.params.id, req.user.id);
    const keys = Object.keys(req.body ?? {});
    if (keys.length !== 1 || keys[0] !== 'name' || typeof req.body.name !== 'string' || !req.body.name.trim()) {
      throw new ApiError(422, 'validation_error', 'Only a non-empty name can be updated', [
        { field: 'name', message: 'Name is required; source and status cannot be changed here' },
      ]);
    }
    project.name = req.body.name.trim();
    await project.save();
    res.json({ project: projectJson(project) });
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const project = await ownedProject(req.params.id, req.user.id);
    const uploads = await Upload.find({ project: project._id, owner: req.user.id }).select('storageKey');
    await Promise.all(uploads.map(({ storageKey }) => storage.remove(storageKey)));
    await Promise.all([
      Room.deleteMany({ project: project._id }),
      Upload.deleteMany({ project: project._id, owner: req.user.id }),
      project.deleteOne(),
    ]);
    res.status(204).end();
  } catch (err) { next(err); }
});

export default router;
