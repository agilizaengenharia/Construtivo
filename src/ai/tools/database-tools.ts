'use server';
/**
 * @fileOverview Ferramentas de banco de dados para Agentes de IA.
 * Permite que a IA consulte dados reais do ConstruControl para análise.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import type { Obra, Transacao } from '@/lib/types';

/**
 * Tool: Obter resumo financeiro de uma obra específica.
 */
export const getFinancialSummary = ai.defineTool(
  {
    name: 'getFinancialSummary',
    description: 'Retorna o total de receitas, despesas e saldo atual de uma obra específica pelo seu ID.',
    inputSchema: z.object({
      obraId: z.string().describe('O ID único da obra no Firestore.'),
    }),
    outputSchema: z.object({
      totalRevenue: z.number().describe('Soma de todas as receitas (recebidas ou pendentes).'),
      totalExpense: z.number().describe('Soma de todas as despesas (pagas ou pendentes).'),
      balance: z.number().describe('Saldo final (Receita - Despesa).'),
      obraName: z.string().describe('Nome da obra consultada.'),
    }),
  },
  async (input) => {
    const { firestore } = initializeFirebase();
    
    // Consultar dados da obra
    const { getDoc } = await import('firebase/firestore');
    const obraSnap = await getDoc((await import('firebase/firestore')).doc(firestore, 'db_obras', input.obraId));
    const obraData = obraSnap.data() as Obra;

    // Consultar transações (obraId ou workId)
    const transactionsRef = collection(firestore, 'db_transactions');
    const q1 = query(transactionsRef, where('obraId', '==', input.obraId));
    const q2 = query(transactionsRef, where('workId', '==', input.obraId));
    
    const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
    const allDocs = [...snap1.docs, ...snap2.docs];
    
    let totalRevenue = 0;
    let totalExpense = 0;

    allDocs.forEach(doc => {
      const t = doc.data() as Transacao;
      const amount = t.value ?? t.amount ?? 0;
      const type = String(t.type || '').toLowerCase();
      
      if (type === 'revenue') totalRevenue += amount;
      else if (type === 'expense') totalExpense += amount;
    });

    return {
      totalRevenue,
      totalExpense,
      balance: totalRevenue - totalExpense,
      obraName: obraData?.name || 'Obra Desconhecida',
    };
  }
);

/**
 * Tool: Listar obras ativas.
 */
export const listObras = ai.defineTool(
  {
    name: 'listObras',
    description: 'Retorna uma lista de todas as obras cadastradas com seus IDs e status atuais.',
    inputSchema: z.void(),
    outputSchema: z.array(z.object({
      id: z.string(),
      name: z.string(),
      status: z.string(),
      client: z.string(),
    })),
  },
  async () => {
    const { firestore } = initializeFirebase();
    const snap = await getDocs(collection(firestore, 'db_obras'));
    return snap.docs.map(doc => {
      const data = doc.data() as Obra;
      return {
        id: doc.id,
        name: data.name,
        status: data.status,
        client: data.cliente,
      };
    });
  }
);
