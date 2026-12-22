import mongoose from 'mongoose';

const TransactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  fornecedor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Fornecedor',
    required: true
  },
  paymentMethod: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PaymentMethod',
    required: true
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  type: {
    type: String,
    enum: ['receita', 'despesa'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  date: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  tags: {
    type: Array,
    default: []
  },
  // Usado quando a transação foi criada automaticamente por um investimento
  observacao: {
    type: String
  },
  isInvestmentTransfer: {
    type: Boolean,
    default: false
  },
  // Parcelamento: todas as parcelas de uma compra têm o mesmo installmentGroup
  installmentGroup: { type: String, default: null },
  installmentNumber: { type: Number, default: null },
  installmentTotal: { type: Number, default: null },
  // Recorrência: de qual "molde" esta transação foi gerada e de qual mês ("AAAA-MM")
  recurrenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recurrence', default: null },
  // Conta ou cartão onde aconteceu (opcional: lançamentos antigos não têm)
  account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
  competencia: { type: String, default: null }
}, {
  timestamps: true
});

// Índices para performance
TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, type: 1 });
// Garante que a mesma recorrência não gere duas transações no mesmo mês
TransactionSchema.index(
  { recurrenceId: 1, competencia: 1 },
  { unique: true, partialFilterExpression: { recurrenceId: { $type: 'objectId' } } }
);

export default mongoose.models.Transaction || mongoose.model('Transaction', TransactionSchema);