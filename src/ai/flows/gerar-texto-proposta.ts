'use server';
/**
 * @fileOverview Fluxo de IA para gerar o texto profissional de uma proposta comercial.
 *
 * - generateProposalText - Função que invoca o fluxo de IA para redigir a proposta.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ProposalInputSchema = z.object({
  obraName: z.string().describe("Nome da obra ou projeto."),
  clienteName: z.string().describe("Nome do cliente."),
  services: z.array(z.string()).describe("Lista de descrições de serviços incluídos."),
});

const ProposalOutputSchema = z.object({
  text: z.string().describe("O texto gerado para a proposta."),
});

// Definindo o prompt de forma nomeada para ser visível no Studio/Dev UI
const generateProposalPrompt = ai.definePrompt({
  name: 'generateProposalPrompt',
  input: { schema: ProposalInputSchema },
  output: { schema: ProposalOutputSchema },
  system: `Você é um consultor comercial sênior da Agiliza Engenharia, uma empresa brasileira de elite.
    Seu objetivo é converter orçamentos em contratos através de textos extremamente profissionais, 
    técnicos e que transmitam máxima segurança ao cliente.`,
  prompt: `Redija uma proposta comercial persuasiva para a obra "{{obraName}}" do cliente "{{clienteName}}".
      
      Serviços incluídos:
      {{#each services}}
      - {{{this}}}
      {{/each}}

      Estrutura esperada:
      1. Abertura formal e agradecimento.
      2. Descritivo técnico dos serviços (valorize a engenharia envolvida).
      3. Compromisso com normas técnicas (ABNT/ANVISA se aplicável).
      4. Fechamento estratégico convidando para assinatura ou reunião.
      
      Use português formal (PT-BR). Evite clichês, foque em autoridade técnica.`,
});

const generateProposalFlow = ai.defineFlow(
  {
    name: 'generateProposalFlow',
    inputSchema: ProposalInputSchema,
    outputSchema: ProposalOutputSchema,
  },
  async (input) => {
    const { output } = await generateProposalPrompt(input);
    return output || { text: '' };
  }
);

export async function generateProposalText(input: z.infer<typeof ProposalInputSchema>) {
  return generateProposalFlow(input);
}
