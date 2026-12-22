import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Transaction from '@/lib/models/Transaction';
import Fornecedor from '@/lib/models/Fornecedor';
import PaymentMethod from '@/lib/models/PaymentMethod';
import Category from '@/lib/models/Category';
import Recurrence from '@/lib/models/Recurrence';
import Account from '@/lib/models/Account';

/**
 * Confere se a conta informada é mesmo do usuário.
 * "" / null / undefined = sem conta (é opcional). Retorna o id ou null.
 * Lança erro se a conta não existir ou for de outra pessoa.
 */
async function validarConta(account: any, userId: string): Promise<string | null> {
  if (!account) return null;
  if (!/^[0-9a-fA-F]{24}$/.test(String(account))) throw new Error('Conta inválida');
  const existe = await (Account as any).exists({ _id: account, userId });
  if (!existe) throw new Error('Conta não encontrada');
  return String(account);
}
import { gerarRecorrencias } from '@/lib/services/gerarRecorrencias';
import { dividirParcelas, somarMeses, competencia } from '@/lib/utils/recorrencia';
import { randomUUID } from 'crypto';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const session = await getServerSession(req, res, authOptions);

  if (!session?.user) {
    return res.status(401).json({ message: 'Não autorizado' });
  }

  await connectDB();

  const userId = (session.user as any).id;

  switch (req.method) {
    case 'GET':
      try {
        // Antes de listar, cria as transações das recorrências que já venceram
        try {
          await gerarRecorrencias(userId);
        } catch (err) {
          console.error('⚠️ Erro ao gerar recorrências:', err);
        }

        const transactions = await (Transaction as any)
          .find({ userId: userId })
          .populate('fornecedor', 'name nome')
          .populate('paymentMethod', 'name nome')
          .populate('category', 'name type icon nome')
          .populate('account', 'name type color')
          .sort({ date: -1 })
          .lean()
          .catch((err: any) => {
            console.warn('⚠️ Populate falhou, buscando sem populate:', err.message);
            return (Transaction as any)
              .find({ userId: userId })
              .sort({ date: -1 })
              .lean();
          });
        
        return res.status(200).json(transactions || []);
      } catch (error: any) {
        console.error('❌ Erro ao buscar transações:', error);
        return res.status(500).json({ 
          message: error.message,
          error: 'Erro ao carregar transações'
        });
      }

    case 'POST':
      try {
        const { 
          fornecedor, 
          paymentMethod, 
          type, 
          category, 
          amount, 
          date, 
          description,
          tags,
          account,
          parcelas,   // número de parcelas (compra parcelada)
          recorrente  // true = repetir todo mês
        } = req.body;

        // Validações
        if (!fornecedor) {
          return res.status(400).json({ message: 'Fornecedor é obrigatório' });
        }

        if (!paymentMethod) {
          return res.status(400).json({ message: 'Forma de pagamento é obrigatória' });
        }

        if (!category) {
          return res.status(400).json({ message: 'Categoria é obrigatória' });
        }

        if (!amount || amount <= 0) {
          return res.status(400).json({ message: 'Valor inválido' });
        }

        if (!date) {
          return res.status(400).json({ message: 'Data é obrigatória' });
        }

        if (!type || (type !== 'receita' && type !== 'despesa')) {
          return res.status(400).json({ message: 'Tipo inválido' });
        }

        // Converter nomes para IDs se necessário
        let fornecedorId = fornecedor;
        let paymentMethodId = paymentMethod;
        let categoryId = category;

        // Se fornecedor não é um ObjectId válido, buscar pelo nome
        if (fornecedor && !fornecedor.match(/^[0-9a-fA-F]{24}$/)) {
          console.log('🔍 Buscando fornecedor por nome:', fornecedor);
          const fornecedorDoc = await (Fornecedor as any).findOne({
            userId,
            $or: [
              { name: fornecedor },
              { nome: fornecedor }
            ]
          });
          
          if (fornecedorDoc) {
            fornecedorId = fornecedorDoc._id;
            console.log('✅ Fornecedor encontrado:', fornecedorId);
          } else {
            console.warn('⚠️ Fornecedor não encontrado, usando valor original');
          }
        }

        // Se paymentMethod não é um ObjectId válido, buscar pelo nome
        if (paymentMethod && !paymentMethod.match(/^[0-9a-fA-F]{24}$/)) {
          console.log('🔍 Buscando forma de pagamento por nome:', paymentMethod);
          const paymentMethodDoc = await (PaymentMethod as any).findOne({
            userId,
            $or: [
              { name: paymentMethod },
              { nome: paymentMethod }
            ]
          });
          
          if (paymentMethodDoc) {
            paymentMethodId = paymentMethodDoc._id;
            console.log('✅ Forma de pagamento encontrada:', paymentMethodId);
          } else {
            console.warn('⚠️ Forma de pagamento não encontrada, usando valor original');
          }
        }

        // Se category não é um ObjectId válido, buscar pelo nome
        if (category && !category.match(/^[0-9a-fA-F]{24}$/)) {
          console.log('🔍 Buscando categoria por nome:', category);
          const categoryDoc = await (Category as any).findOne({
            userId,
            type,
            $or: [
              { name: category },
              { nome: category }
            ]
          });
          
          if (categoryDoc) {
            categoryId = categoryDoc._id;
            console.log('✅ Categoria encontrada:', categoryId);
          } else {
            console.warn('⚠️ Categoria não encontrada, usando valor original');
          }
        }

        // Processar tags
        let processedTags = [];
        if (tags && Array.isArray(tags)) {
          processedTags = tags;
        }

        // Corrigir data para não perder 1 dia (timezone)
        // Se a data vem como "2024-12-29", adicionar horário meio-dia
        const dateObj = new Date(date + 'T12:00:00');

        let accountId: string | null = null;
        try {
          accountId = await validarConta(account, userId);
        } catch (e: any) {
          return res.status(400).json({ message: e.message });
        }

        const transactionData = {
          userId: userId,
          fornecedor: fornecedorId,
          paymentMethod: paymentMethodId,
          type,
          category: categoryId,
          amount: parseFloat(amount),
          date: dateObj,
          description: description || '',
          account: accountId,
        };

        if (processedTags.length > 0) {
          (transactionData as any).tags = processedTags;
        }

        const totalParcelas = Number(parcelas) || 1;

        if (recorrente && totalParcelas > 1) {
          return res.status(400).json({ message: 'Escolha parcelado OU recorrente, não os dois' });
        }

        // ===== Compra parcelada: cria uma transação por mês =====
        if (totalParcelas > 1) {
          if (!Number.isInteger(totalParcelas) || totalParcelas > 72) {
            return res.status(400).json({ message: 'Número de parcelas inválido (2 a 72)' });
          }
          const valores = dividirParcelas(parseFloat(amount), totalParcelas);
          const grupo = randomUUID();
          const docs = valores.map((valor, i) => ({
            ...transactionData,
            amount: valor,
            date: somarMeses(dateObj, i),
            description: `${description ? description + ' ' : ''}(${i + 1}/${totalParcelas})`,
            installmentGroup: grupo,
            installmentNumber: i + 1,
            installmentTotal: totalParcelas,
          }));
          const criadas = await (Transaction as any).insertMany(docs);
          return res.status(201).json({ parcelas: criadas.length, installmentGroup: grupo });
        }

        // ===== Recorrente: cria o "molde" + a primeira ocorrência =====
        if (recorrente) {
          const recurrence = await (Recurrence as any).create({
            userId,
            fornecedor: fornecedorId,
            paymentMethod: paymentMethodId,
            category: categoryId,
            account: accountId,
            type,
            amount: parseFloat(amount),
            description: description || '',
            tags: processedTags,
            dayOfMonth: dateObj.getDate(),
            startDate: dateObj,
          });
          const transaction = await (Transaction as any).create({
            ...transactionData,
            description: description ? `${description} (recorrente)` : 'Lançamento recorrente',
            recurrenceId: recurrence._id,
            competencia: competencia(dateObj),
          });
          return res.status(201).json(transaction);
        }

        const transaction = await (Transaction as any).create(transactionData);

        return res.status(201).json(transaction);
      } catch (error: any) {
        console.error('❌ Erro ao criar transação:', error);
        return res.status(500).json({ 
          message: error.message,
          error: 'Erro ao criar transação'
        });
      }

    case 'PATCH':
      // Muda só a data (usado no "Pagar hoje" das contas a pagar)
      try {
        const { id } = req.query;
        const { date } = req.body;
        if (!id || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return res.status(400).json({ message: 'ID e data (AAAA-MM-DD) são obrigatórios' });
        }
        const transaction = await (Transaction as any).findOneAndUpdate(
          { _id: id, userId },
          { date: new Date(date + 'T12:00:00') },
          { new: true }
        );
        if (!transaction) {
          return res.status(404).json({ message: 'Transação não encontrada' });
        }
        return res.status(200).json(transaction);
      } catch (error: any) {
        return res.status(500).json({ message: error.message });
      }

    case 'DELETE':
      try {
        const { id } = req.query;

        if (!id) {
          return res.status(400).json({ message: 'ID é obrigatório' });
        }

        const transaction = await (Transaction as any).findOneAndDelete({
          _id: id,
          userId: userId
        });

        if (!transaction) {
          return res.status(404).json({ message: 'Transação não encontrada' });
        }

        console.log('✅ Transação deletada:', id);

        return res.status(200).json({ message: 'Transação deletada com sucesso' });
      } catch (error: any) {
        console.error('❌ Erro ao deletar transação:', error);
        return res.status(500).json({ 
          message: error.message,
          error: 'Erro ao deletar transação'
        });
      }

    case 'PUT':
      try {
        const { id } = req.query;
        const { 
          fornecedor, 
          paymentMethod, 
          type, 
          category, 
          amount, 
          date, 
          description,
          tags,
          account
        } = req.body;

        if (!id) {
          return res.status(400).json({ message: 'ID é obrigatório' });
        }

        // Converter nomes para IDs se necessário (mesmo processo do POST)
        let fornecedorId = fornecedor;
        let paymentMethodId = paymentMethod;
        let categoryId = category;

        if (fornecedor && !fornecedor.match(/^[0-9a-fA-F]{24}$/)) {
          const fornecedorDoc = await (Fornecedor as any).findOne({
            userId,
            $or: [{ name: fornecedor }, { nome: fornecedor }]
          });
          if (fornecedorDoc) fornecedorId = fornecedorDoc._id;
        }

        if (paymentMethod && !paymentMethod.match(/^[0-9a-fA-F]{24}$/)) {
          const paymentMethodDoc = await (PaymentMethod as any).findOne({
            userId,
            $or: [{ name: paymentMethod }, { nome: paymentMethod }]
          });
          if (paymentMethodDoc) paymentMethodId = paymentMethodDoc._id;
        }

        if (category && !category.match(/^[0-9a-fA-F]{24}$/)) {
          const categoryDoc = await (Category as any).findOne({
            userId,
            type,
            $or: [{ name: category }, { nome: category }]
          });
          if (categoryDoc) categoryId = categoryDoc._id;
        }

        const dateObj = new Date(date + 'T12:00:00');

        let accountIdPut: string | null = null;
        try {
          accountIdPut = await validarConta(account, userId);
        } catch (e: any) {
          return res.status(400).json({ message: e.message });
        }

        const updateData: any = {
          account: accountIdPut,
          fornecedor: fornecedorId,
          paymentMethod: paymentMethodId,
          type,
          category: categoryId,
          amount: parseFloat(amount),
          date: dateObj,
          description: description || '',
        };

        if (tags && Array.isArray(tags)) {
          updateData.tags = tags;
        }

        const transaction = await (Transaction as any).findOneAndUpdate(
          { _id: id, userId },
          updateData,
          { new: true }
        )
          .populate('fornecedor', 'name nome')
          .populate('paymentMethod', 'name nome')
          .populate('category', 'name type icon nome')
          .populate('account', 'name type color');

        if (!transaction) {
          return res.status(404).json({ message: 'Transação não encontrada' });
        }

        return res.status(200).json(transaction);
      } catch (error: any) {
        console.error('❌ Erro ao atualizar transação:', error);
        return res.status(500).json({ 
          message: error.message,
          error: 'Erro ao atualizar transação'
        });
      }

    default:
      return res.status(405).json({ message: 'Método não permitido' });
  }
}