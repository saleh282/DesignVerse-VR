import { config } from '../config.js';

export class FloorplanServiceError extends Error {
  constructor(message, { status = null, code = 'floorplan_failed' } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Sends the image to the floor-plan AI service (dummy now, real model later).
// Contract: POST /floorplan, multipart "image" + optional "wallLengthM",
// response body = Room Model JSON.
export async function analyzeFloorplan({ buffer, mimeType, filename, wallLengthM }) {
  const form = new FormData();
  form.append('image', new Blob([buffer], { type: mimeType }), filename);
  if (wallLengthM != null) form.append('wallLengthM', String(wallLengthM));

  let res;
  try {
    res = await fetch(`${config.floorplanServiceUrl}/floorplan`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(config.floorplanTimeoutMs),
    });
  } catch (err) {
    const timedOut = err.name === 'TimeoutError';
    throw new FloorplanServiceError(
      timedOut ? 'Floor-plan service timed out' : `Floor-plan service unreachable: ${err.message}`,
      { code: timedOut ? 'floorplan_timeout' : 'floorplan_unavailable' },
    );
  }

  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new FloorplanServiceError('Floor-plan service returned invalid JSON', { status: res.status });
  }

  if (!res.ok) {
    const message = body?.detail?.message || `Floor-plan service returned HTTP ${res.status}`;
    throw new FloorplanServiceError(message, { status: res.status, code: body?.detail?.code || 'floorplan_failed' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new FloorplanServiceError('Floor-plan service did not return a Room Model object', { status: res.status });
  }
  return body;
}
