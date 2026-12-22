import mongoose from 'mongoose';

/**
 * Conta ou cartão de crédito.
 *  - corrente / poupanca / carteira: têm saldo (começa no saldo inicial)
 *  - cartao: tem limite, dia de fechamento e dia de vencimento da fatura
 */
const AccountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Nome é obrigatório'], trim: true, maxlength: 40 },
    type: { type: String, enum: ['corrente', 'poupanca', 'carteira', 'cartao'], required: true },
    color: { type: String, default: '#019e90' },
    initialBalance: { type: Number, default: 0 },
    creditLimit: { type: Number, default: 0, min: 0 },
    closingDay: { type: Number, min: 1, max: 31, default: null },
    dueDay: { type: Number, min: 1, max: 31, default: null },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

AccountSchema.index({ userId: 1, archived: 1 });

export default mongoose.models.Account || mongoose.model('Account', AccountSchema);
