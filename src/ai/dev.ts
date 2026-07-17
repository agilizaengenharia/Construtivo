import { config } from 'dotenv';
config();

// Registro de Ferramentas
import './tools/database-tools';

// Importação de todos os fluxos para registro no Genkit Dev UI
import './flows/gerar-texto-proposta';
import './flows/processar-cartao-ponto';
import './flows/update-simples-flow';
import './flows/budget-comparison';
