
import type { User as FirebaseUser } from 'firebase/auth';

export type User = FirebaseUser;

export interface Obra {
  id: string;
  name: string;
  cliente: string;
  startDate: string;
  endDate: string;
  status: 'planning' | 'ongoing' | 'completed' | 'on-hold';
  budget: number;
  members: { [key: string]: 'owner' | 'editor' | 'viewer' };
  description?: string;
  condicaoPagamento: string;
  detalhesFaturamento: string;
}

export type TransactionType = 'revenue' | 'expense' | 'REVENUE' | 'EXPENSE';
export type TransactionStatus = 'pending' | 'paid' | 'PENDING' | 'PAID';

export interface Transacao {
  id: string;
  type: TransactionType;
  status?: TransactionStatus;
  description?: string;

  // New schema fields from user
  value?: number;
  date?: any; // Can be Timestamp
  paymentDate?: any; // Can be Timestamp
  paidValue?: number;
  workId?: string;
  workName?: string;
  clientId?: string;
  clientName?: string;
  supplierId?: string;
  supplierName?: string;
  categoryId?: string;
  categoryName?: string;
  accountId?: string;
  accountName?: string;
  costCenterId?: string;
  costCenterName?: string;
  paymentMethodId?: string;
  paymentMethodName?: string;
  observation?: string;
  costType?: 'fixo' | 'variavel';
  
  // Old schema fields for backwards compatibility
  amount?: number;
  dueDate?: string; // string date
  obraId?: string;
  fornecedor_cliente?: string;
  category?: string;
  conta?: string;
  centroDeCusto?: string;
  obs?: string;
  paidAmount?: number;
  formaDePagamento?: string;
  numeroParcelas?: number;
}


export interface Pessoa {
  id: string;
  name: string;
  razaoSocial?: string;
  ie?: string;
  im?: string;
  cnae?: string;
  isCliente: boolean;
  isFornecedor: boolean;
  isFuncionario: boolean;

  // Common
  email?: string;
  phone?: string;
  cpfCnpj?: string;
  tipoPessoa?: 'pessoa_juridica' | 'pessoa_fisica';
  dataNascFundacao?: string;
  genero?: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  site?: string;
  observacoes?: string;
  status?: 'Ativo' | 'Inativo';

  // Funcionario specific
  role?: string;
  admissionDate?: string;
  dismissalDate?: string;
  jornadaId?: string;
  salario?: number;

  // Faturamento
  condicaoPagamentoPadrao?: string;
  detalhesFaturamentoPadrao?: string;
}


export interface Categoria {
    id: string;
    name: string;
    type: 'receita' | 'despesa';
    color?: string;
    icon?: string;
    costType?: 'fixo' | 'variavel';
}

export interface CentroDeCusto {
  id: string;
  name: string;
}

export interface Insumo {
  id: string;
  name: string;
  code?: string;
  category?: string;
  unit?: string;
  referencePrice?: number;
  status?: 'Ativo' | 'Inativo';
}

export interface Servico {
  id: string;
  name: string;
  description?: string;
  unit: string;
  price: number;
}

export interface Ponto {
  id: string;
  funcionarioId: string;
  date: string;
  entrada: string;
  saidaAlmoco?: string;
  retornoAlmoco?: string;
  saida: string;
  horasTrabalhadas?: number;
  observacoes?: string;
}

export interface CondicaoDePagamento {
  id: string;
  name: string;
  description?: string;
}

export interface ContaBancaria {
  id: string;
  name: string;
  bank: string;
  agency: string;
  accountNumber: string;
}

export interface FormaDePagamento {
  id: string;
  name: string;
}

export interface TipoDeCadastro {
  id: string;
  name: string;
  description?: string;
}

export interface JornadaDeTrabalho {
  id: string;
  name: string;
  entrada: string;
  saidaAlmoco?: string;
  retornoAlmoco?: string;
  saida: string;
  diasDeTrabalho?: number[]; // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
}

export interface Avaliacao {
  id: string;
  funcionarioId: string;
  avaliadorName: string;
  title: string;
  date: string;
  comunicacao: number;
  proatividade: number;
  trabalhoEmEquipe: number;
  qualidadeEntrega: number;
  pontualidade: number;
  pontosFortes: string;
  pontosAMelhorar: string;
  feedback: string;
  createdAt: any; // Firestore Timestamp
}

export interface ComposicaoDeServico {
  id: string;
  code: string;
  description: string;
  unit: string;
  totalCost: number;
}

export interface AnexoFaixa {
  faixa: string;
  receita: string;
  aliquota: string;
  aDeduzir: string;
}

export interface SimplesNacionalAnexo {
  id: string;
  name: string;
  slug: string;
  faixas: AnexoFaixa[];
}

export interface Empresa {
  id: string;
  codigo?: string;
  tipoEmpresa: 'matriz' | 'filial';
  crt: 'simples_nacional' | 'simples_nacional_excesso' | 'regime_normal';
  cnpj: string;
  ie?: string;
  im?: string;
  nomeFantasia: string;
  razaoSocial: string;
  cnae?: string;
  ieSt?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  responsavel?: string;
  email?: string;
  telefone?: string;
  fax?: string;
  crtIssqn?: string;
  usarImagemFundo?: boolean;
  imagemFundoUrl?: string;
  logoUrl?: string;
}
