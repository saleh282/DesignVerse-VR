// Error format shared with the suggestions service contract:
// { "detail": { "code": "...", "message": "...", "errors": [...] } }

export class ApiError extends Error {
  constructor(status, code, message, errors = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function notFound(req, res) {
  res.status(404).json({
    detail: { code: 'not_found', message: `Route ${req.method} ${req.path} not found`, errors: [] },
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      detail: { code: err.code, message: err.message, errors: err.errors },
    });
  }

  if (err.name === 'ValidationError') {
    // Mongoose validation error
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return res.status(422).json({ detail: { code: 'validation_error', message: 'Invalid data', errors } });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      detail: { code: 'invalid_id', message: `Invalid ${err.path}`, errors: [] },
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ detail: { code: 'invalid_json', message: 'Malformed JSON body', errors: [] } });
  }

  console.error(err);
  return res.status(500).json({ detail: { code: 'internal_error', message: 'Internal server error', errors: [] } });
}
