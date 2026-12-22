import mongoose from 'mongoose';

/**
 * Transferência entre contas (ex.: da corrente para a poupança)
 * ou pagamento de fatura (da corrente para o cartão).
 * Não é receita nem despesa: o dinheiro só muda de lugar.
 */
const TransferSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, required: true },
    description: { type: String, default: '' },
    faturaRef: { type: String, default: null }, // "2026-12" quando é pagamento de fatura
  },
  { timestamps: true }
);

TransferSchema.index({ userId: 1, date: -1 });

export default mongoose.models.Transfer || mongoose.model('Transfer', TransferSchema);
