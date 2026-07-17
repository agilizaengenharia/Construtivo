'use server';
/**
 * @fileOverview Fluxo de IA para buscar e atualizar as tabelas do Simples Nacional.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/firebase';
import { collection, writeBatch, doc } from 'firebase/firestore';


const AnexoFaixaSchema = z.object({
  faixa: z.string().describe('O número da faixa.'),
  receita: z.string().describe('A faixa de receita bruta em 12 meses.'),
  aliquota: z.string().describe('A alíquota correspondente.'),
  aDeduzir: z.string().describe('O valor a deduzir.'),
});

const AnexoSchema = z.object({
  name: z.string().describe('O nome do anexo (ex: "Anexo I - Comércio").'),
  slug: z.string().describe('Um identificador para o anexo (ex: "anexo1").'),
  faixas: z.array(AnexoFaixaSchema),
});

const UpdateSimplesOutputSchema = z.array(AnexoSchema);
export type UpdateSimplesOutput = z.infer<typeof UpdateSimplesOutputSchema>;

// Mock data, as direct scraping is not feasible. Data based on https://conube.com.br/blog/o-que-e-simples-nacional/
const mockSimplesData: UpdateSimplesOutput = [
    {
        name: 'Anexo I – Comércio',
        slug: 'anexo1',
        faixas: [
            { faixa: '1ª', receita: 'Até 180.000,00', aliquota: '4,00%', aDeduzir: '–' },
            { faixa: '2ª', receita: 'De 180.000,01 a 360.000,00', aliquota: '7,30%', aDeduzir: '5.940,00' },
            { faixa: '3ª', receita: 'De 360.000,01 a 720.000,00', aliquota: '9,50%', aDeduzir: '13.860,00' },
            { faixa: '4ª', receita: 'De 720.000,01 a 1.800.000,00', aliquota: '10,70%', aDeduzir: '22.500,00' },
            { faixa: '5ª', receita: 'De 1.800.000,01 a 3.600.000,00', aliquota: '14,30%', aDeduzir: '87.300,00' },
            { faixa: '6ª', receita: 'De 3.600.000,01 a 4.800.000,00', aliquota: '19,00%', aDeduzir: '378.000,00' },
        ],
    },
    {
        name: 'Anexo II – Indústria',
        slug: 'anexo2',
        faixas: [
            { faixa: '1ª', receita: 'Até 180.000,00', aliquota: '4,50%', aDeduzir: '–' },
            { faixa: '2ª', receita: 'De 180.000,01 a 360.000,00', aliquota: '7,80%', aDeduzir: '5.940,00' },
            { faixa: '3ª', receita: 'De 360.000,01 a 720.000,00', aliquota: '10,00%', aDeduzir: '13.860,00' },
            { faixa: '4ª', receita: 'De 720.000,01 a 1.800.000,00', aliquota: '11,20%', aDeduzir: '22.500,00' },
            { faixa: '5ª', receita: 'De 1.800.000,01 a 3.600.000,00', aliquota: '14,70%', aDeduzir: '85.500,00' },
            { faixa: '6ª', receita: 'De 3.600.000,01 a 4.800.000,00', aliquota: '30,00%', aDeduzir: '720.000,00' },
        ],
    },
    {
        name: 'Anexo III – Prestadores de Serviço (aluguéis, academia, etc.)',
        slug: 'anexo3',
        faixas: [
            { faixa: '1ª', receita: 'Até 180.000,00', aliquota: '6,00%', aDeduzir: '–' },
            { faixa: '2ª', receita: 'De 180.000,01 a 360.000,00', aliquota: '11,20%', aDeduzir: '9.360,00' },
            { faixa: '3ª', receita: 'De 360.000,01 a 720.000,00', aliquota: '13,50%', aDeduzir: '17.640,00' },
            { faixa: '4ª', receita: 'De 720.000,01 a 1.800.000,00', aliquota: '16,00%', aDeduzir: '35.640,00' },
            { faixa: '5ª', receita: 'De 1.800.000,01 a 3.600.000,00', aliquota: '21,00%', aDeduzir: '125.640,00' },
            { faixa: '6ª', receita: 'De 3.600.000,01 a 4.800.000,00', aliquota: '33,00%', aDeduzir: '648.000,00' },
        ],
    },
    {
        name: 'Anexo IV – Prestadores de Serviço (limpeza, obras, etc.)',
        slug: 'anexo4',
        faixas: [
            { faixa: '1ª', receita: 'Até 180.000,00', aliquota: '4,50%', aDeduzir: '–' },
            { faixa: '2ª', receita: 'De 180.000,01 a 360.000,00', aliquota: '9,00%', aDeduzir: '8.100,00' },
            { faixa: '3ª', receita: 'De 360.000,01 a 720.000,00', aliquota: '10,20%', aDeduzir: '12.420,00' },
            { faixa: '4ª', receita: 'De 720.000,01 a 1.800.000,00', aliquota: '14,00%', aDeduzir: '39.780,00' },
            { faixa: '5ª', receita: 'De 1.800.000,01 a 3.600.000,00', aliquota: '22,00%', aDeduzir: '183.780,00' },
            { faixa: '6ª', receita: 'De 3.600.000,01 a 4.800.000,00', aliquota: '33,00%', aDeduzir: '828.000,00' },
        ],
    },
    {
        name: 'Anexo V – Prestadores de Serviço (auditoria, tecnologia, etc.)',
        slug: 'anexo5',
        faixas: [
            { faixa: '1ª', receita: 'Até 180.000,00', aliquota: '15,50%', aDeduzir: '–' },
            { faixa: '2ª', receita: 'De 180.000,01 a 360.000,00', aliquota: '18,00%', aDeduzir: '4.500,00' },
            { faixa: '3ª', receita: 'De 360.000,01 a 720.000,00', aliquota: '19,50%', aDeduzir: '9.900,00' },
            { faixa: '4ª', receita: 'De 720.000,01 a 1.800.000,00', aliquota: '20,50%', aDeduzir: '17.100,00' },
            { faixa: '5ª', receita: 'De 1.800.000,01 a 3.600.000,00', aliquota: '23,00%', aDeduzir: '62.100,00' },
            { faixa: '6ª', receita: 'De 3.600.000,01 a 4.800.000,00', aliquota: '30,50%', aDeduzir: '540.000,00' },
        ],
    },
];

const getSimplesNacionalData = ai.defineTool(
    {
        name: 'getSimplesNacionalData',
        description: 'Busca as tabelas e anexos mais recentes do Simples Nacional. Como a busca direta no site da Receita Federal não é possível, esta ferramenta retorna os dados mais recentes conhecidos.',
        outputSchema: UpdateSimplesOutputSchema,
    },
    async () => {
        return mockSimplesData;
    }
);

async function saveSimplesDataToFirestore(data: UpdateSimplesOutput) {
  const { firestore } = initializeFirebase();
  const batch = writeBatch(firestore);
  const simplesCollection = collection(firestore, 'db_simples_nacional');

  data.forEach(anexo => {
    const docRef = doc(simplesCollection, anexo.slug);
    batch.set(docRef, anexo);
  });

  await batch.commit();
}


const updateSimplesTablesFlow = ai.defineFlow(
    {
        name: 'updateSimplesTablesFlow',
        inputSchema: z.void(),
        outputSchema: UpdateSimplesOutputSchema,
    },
    async () => {
        const { output } = await ai.runTool(getSimplesNacionalData, undefined);
        if (!output) {
          throw new Error('Não foi possível obter os dados do Simples Nacional.');
        }
        
        try {
            await saveSimplesDataToFirestore(output);
            return output;
        } catch (error: any) {
            console.error("Firestore save error:", error);
            throw new Error(`Falha ao salvar dados no Firestore: ${error.message}`);
        }
    }
);

export async function updateSimplesTables(): Promise<UpdateSimplesOutput> {
    return updateSimplesTablesFlow();
}
