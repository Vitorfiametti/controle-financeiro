import mongoose from 'mongoose';

/** Meta de economia (ex.: "Viagem", R$ 5.000 até julho) */
const GoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Nome é obrigatório'], trim: true },
    icon: { type: String, default: '🎯' },
    targetAmount: { type: Number, required: true, min: 0.01 },
    currentAmount: { type: Number, default: 0, min: 0 },
    deadline: { type: Date, default: null },
  },
  { timestamps: true }
);

GoalSchema.index({ userId: 1 });

export default mongoose.models.Goal || mongoose.model('Goal', GoalSchema);
