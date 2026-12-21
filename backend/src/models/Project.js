import mongoose from 'mongoose';

// One project = one apartment / space the user is designing.
// source tells which scenario created it:
//   floorplan  -> scenario 1 (photo of a floor plan from mobile)
//   empty_scan -> scenario 2 (empty room scanned by the headset)
//   furnished_scan -> scenario 3 (furnished room scanned by the headset)
const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    source: {
      type: String,
      enum: ['floorplan', 'empty_scan', 'furnished_scan'],
      required: true,
    },
    // pending    -> created, waiting for a floor plan / scan
    // processing -> floor plan sent to the AI service
    // ready      -> Room Model available
    // failed     -> processing failed (see error)
    status: {
      type: String,
      enum: ['pending', 'processing', 'ready', 'failed'],
      default: 'pending',
    },
    error: { type: String, default: null },
  },
  { timestamps: true },
);

export const Project = mongoose.model('Project', projectSchema);
