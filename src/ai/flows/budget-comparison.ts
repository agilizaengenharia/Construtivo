'use server';
/**
 * @fileOverview Fluxo de IA para comparação de Orçado vs. Realizado.
 * Analisa se a obra está dentro do orçamento e sugere correções.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { getFinancialSummary } from '../tools/database-tools';

const BudgetAnalysisInputSchema = z.object({
  obraId: z.string().describe("ID da obra para análise."),
});

const BudgetAnalysisOutputSchema = z.object({
  summary: z.string().describe("Resumo executivo da situação."),
  healthScore: z.number().describe("Nota de 0 a 100 para a saúde financeira."),
  alerts: z.array(z.string()).describe("Lista de pontos de atenção."),
  recommendations: z.array(z.string()).describe("Sugestões de ações para o gestor."),
});

const budgetAnalysisPrompt = ai.definePrompt({
  name: 'budgetAnalysisPrompt',
  input: { schema: BudgetAnalysisInputSchema },
  output: { schema: BudgetAnalysisOutputSchema },
  tools: [getFinancialSummary],
  system: `Você é um Engenheiro Orçamentista Sênior e Analista Financeiro da ConstruControl.
    Sua missão é analisar os dados financeiros de uma obra e fornecer um diagnóstico preciso.
    
    Diretrizes:
    1. Use a ferramenta getFinancialSummary para obter os números reais.
    2. Compare o saldo e as despesas.
    3. Seja crítico: se a despesa estiver alta demais para o estágio da obra, alerte o gestor.
    4. O tom deve ser profissional, direto e focado em preservação de margem de lucro.`,
  prompt: `Analise a saúde financeira da obra com ID: {{obraId}}. 
    Avalie os totais de receitas e despesas e gere um relatório de conformidade orçamentária.`,
});

export const budgetAnalysisFlow = ai.defineFlow(
  {
    name: 'budgetAnalysisFlow',
    inputSchema: BudgetAnalysisInputSchema,
    outputSchema: BudgetAnalysisOutputSchema,
  },
  async (input) => {
    const { output } = await budgetAnalysisPrompt(input);
    if (!output) throw new Error("Falha na análise da IA.");
    return output;
  }
);

export async function analyzeWorkBudget(obraId: string) {
  return budgetAnalysisFlow({ obraId });
}
