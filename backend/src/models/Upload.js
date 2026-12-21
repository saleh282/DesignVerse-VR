import mongoose from 'mongoose';

// A floor-plan image uploaded from the mobile app (scenario 1).
const uploadSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['floorplan'], default: 'floorplan' },
    storageKey: { type: String, required: true }, // path/key in the storage backend
    url: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    // Scale input from the user (length of one wall in metres), used by the AI service
    wallLengthM: { type: Number, default: null },
  },
  { timestamps: true },
);

export const Upload = mongoose.model('Upload', uploadSchema);
