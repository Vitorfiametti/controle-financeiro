import mongoose from 'mongoose';

/**
 * Lançamento recorrente (ex.: aluguel, salário, Netflix).
 * Ele não é uma transação: é um "molde". Todo mês o sistema cria
 * a transação daquele mês a partir deste molde.
 */
const RecurrenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fornecedor: { type: mongoose.Schema.Types.ObjectId, ref: 'Fornecedor', required: true },
    paymentMethod: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentMethod', required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
    type: { type: String, enum: ['receita', 'despesa'], required: true },
    amount: { type: Number, required: true, min: 0 },
    description: { type: String, default: '' },
    tags: { type: Array, default: [] },
    dayOfMonth: { type: Number, required: true, min: 1, max: 31 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null }, // null = sem data para acabar
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

RecurrenceSchema.index({ userId: 1, active: 1 });

export default mongoose.models.Recurrence || mongoose.model('Recurrence', RecurrenceSchema);
