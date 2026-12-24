import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from './error.js';
import { User } from '../models/index.js';

// AUTH HOOK (SCRUM-130, Haneen).
// The auth middleware should verify the token and set req.user = { id, ... }
// before this runs. Routes that need a user use requireUser.
// Until auth is merged, DEV_AUTH=true lets the upload flow be tested:
//   - X-User-Id: <ObjectId> header -> that user
//   - no header                    -> a shared "dev" user, created on first use
// Never enable DEV_AUTH on the public server.
const DEV_EMAIL = 'dev@designverse.local';

async function devUser(req) {
  const headerId = req.get('x-user-id');
  if (headerId) {
    if (!mongoose.isValidObjectId(headerId)) throw new ApiError(400, 'invalid_id', 'Invalid X-User-Id');
    const user = await User.findById(headerId);
    if (!user) throw new ApiError(401, 'unauthorized', 'User in X-User-Id not found');
    return user;
  }
  return User.findOneAndUpdate(
    { email: DEV_EMAIL },
    { $setOnInsert: { name: 'Dev User', email: DEV_EMAIL, passwordHash: '!dev-no-login' } },
    { upsert: true, new: true },
  );
}

// Authentication middleware
export async function authenticateToken(req, res, next) {
  try {
    const authorization = req.get('authorization');

    // No token: let the next middleware decide what to do.
    if (!authorization) {
      return next();
    }

    // Extract the token from "Bearer <token>".
    const match = authorization.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      throw new ApiError(401, 'invalid_token', 'Invalid Authorization header');
    }

    const token = match[1];

    if (!config.jwtSecret) {
      throw new ApiError(
        500,
        'server_configuration_error',
        'JWT_SECRET is not configured',
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new ApiError(401, 'invalid_token', 'Invalid or expired token');
    }

    // Our tokens must contain the user's ID in the "sub" claim.
    if (!decoded || typeof decoded === 'string' || !decoded.sub) {
      throw new ApiError(401, 'invalid_token', 'Invalid token payload');
    }

    if (!mongoose.isValidObjectId(decoded.sub)) {
      throw new ApiError(401, 'invalid_token', 'Invalid user ID in token');
    }

    const user = await User.findById(decoded.sub);

    if (!user) {
      throw new ApiError(401, 'unauthorized', 'User no longer exists');
    }

    // Make the authenticated user available to routes and controllers.
    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    return next();
  } catch (err) {
    next(err);
  }
}

export async function requireUser(req, res, next) {
  try {
    if (req.user?.id) return next();
    if (config.devAuth) {
      const user = await devUser(req);
      req.user = { id: user._id.toString(), email: user.email, dev: true };
      return next();
    }
    throw new ApiError(401, 'unauthorized', 'Login required');
  } catch (err) {
    next(err);
  }
}
