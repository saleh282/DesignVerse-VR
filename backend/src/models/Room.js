import mongoose from 'mongoose';

// Stores the Room Model JSON for a project (the contract in shared/room-model/).
// The document itself is kept as-is (Mixed) and validated against the shared
// schema before saving; the backend does not reshape it.
const roomSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, unique: true },
    schemaVersion: { type: String, required: true }, // e.g. "1.2.0"
    model: { type: mongoose.Schema.Types.Mixed, required: true },
    // Phase 2 (version history) will move older copies to a separate collection.
  },
  { timestamps: true, minimize: false },
);

export const Room = mongoose.model('Room', roomSchema);
