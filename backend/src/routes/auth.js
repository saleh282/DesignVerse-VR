import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from '../middleware/error.js';
import { authenticateToken } from '../middleware/auth.js';
import { User } from '../models/index.js';

const router = Router();

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    language: user.language,
    role: user.role,
  };
}

function issueToken(user) {
  if (!config.jwtSecret) {
    throw new ApiError(500, 'server_configuration_error', 'JWT_SECRET is not configured');
  }
  return jwt.sign({}, config.jwtSecret, { subject: user._id.toString(), expiresIn: config.jwtExpiresIn });
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, language } = req.body ?? {};
    const errors = [];
    if (typeof name !== 'string' || !name.trim()) errors.push({ field: 'name', message: 'Name is required' });
    if (typeof email !== 'string' || !email.trim()) errors.push({ field: 'email', message: 'Email is required' });
    if (typeof password !== 'string' || password.length < 8) errors.push({ field: 'password', message: 'Password must be at least 8 characters' });
    if (language !== undefined && !['ar', 'en'].includes(language)) errors.push({ field: 'language', message: 'Language must be ar or en' });
    if (errors.length) throw new ApiError(422, 'validation_error', 'Invalid data', errors);

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      throw new ApiError(409, 'email_in_use', 'An account with this email already exists');
    }
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12),
      ...(language ? { language } : {}),
    });
    res.status(201).json({ user: publicUser(user), token: issueToken(user) });
  } catch (err) {
    if (err.code === 11000) return next(new ApiError(409, 'email_in_use', 'An account with this email already exists'));
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new ApiError(422, 'validation_error', 'Email and password are required', [
        { field: 'email', message: 'Email is required' },
        { field: 'password', message: 'Password is required' },
      ]);
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect');
    }
    res.json({ user: publicUser(user), token: issueToken(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    if (!req.user?.id) throw new ApiError(401, 'unauthorized', 'Login required');
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'not_found', 'User not found');
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
