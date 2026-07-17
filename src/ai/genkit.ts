
import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [
    googleAI({ apiKey: process.env.GOOGLE_GENAI_API_KEY }),
  ],
  // Modelo estável e robusto para importação no Google AI Studio
  model: 'googleai/gemini-1.5-flash',
});
