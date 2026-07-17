'use server';
/**
 * @fileOverview Fluxo de IA para processar imagens de cartões de ponto usando OCR.
 *
 * - processarCartaoPonto - Função principal que invoca o fluxo de IA.
 * - PontoOutput - O tipo de retorno da função.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// Esquema de entrada para o fluxo
const PontoInputSchema = z.object({
  imageDataUri: z.string().describe("Uma foto de um cartão de ponto, como um data URI."),
});

// Define a estrutura de um único registro de ponto
const PontoEntrySchema = z.object({
    date: z.string().describe("A data do registro no formato YYYY-MM-DD."),
    entrada: z.string().describe("A hora de entrada no formato HH:MM."),
    saidaAlmoco: z.string().optional().describe("A hora de início do intervalo de almoço no formato HH:MM."),
    retornoAlmoco: z.string().optional().describe("A hora de término do intervalo de almoço no formato HH:MM."),
    saida: z.string().describe("A hora de saída no formato HH:MM."),
});

// O esquema de saída é um array de registros
const PontoOutputSchema = z.array(PontoEntrySchema);
export type PontoOutput = z.infer<typeof PontoOutputSchema>;

// O prompt para o modelo de IA
const processarPontoPrompt = ai.definePrompt({
  name: 'processarPontoPrompt',
  input: { schema: PontoInputSchema },
  output: { schema: PontoOutputSchema },
  system: `Você é um sistema especializado em OCR e RH. Sua tarefa é extrair dados de pontos manuais 
    com precisão cirúrgica. Se houver rasuras, tente interpretar o valor mais provável ou omita se estiver ilegível.`,
  prompt: `Analise a imagem do cartão de ponto e extraia todos os registros.
    
    Regras de Formatação:
    - Data: YYYY-MM-DD
    - Horas: HH:MM (24h)
    - Retorne apenas o array JSON puro.

    Imagem: {{media url=imageDataUri}}`,
});

// A função principal do fluxo
const processarCartaoPontoFlow = ai.defineFlow(
  {
    name: 'processarCartaoPontoFlow',
    inputSchema: PontoInputSchema,
    outputSchema: PontoOutputSchema,
  },
  async (input) => {
    const { output } = await processarPontoPrompt(input);
    return output || [];
  }
);

// Função de invólucro para ser chamada do cliente
export async function processarCartaoPonto(imageDataUri: string): Promise<PontoOutput> {
  return processarCartaoPontoFlow({ imageDataUri });
}
