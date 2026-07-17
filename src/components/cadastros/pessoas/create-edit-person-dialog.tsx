'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFirestore, useCollection } from '@/firebase';
import { collection, doc, serverTimestamp, writeBatch, getDoc } from 'firebase/firestore';
import { Loader2, User, MapPin, Info, Search, Receipt, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import type { Pessoa, JornadaDeTrabalho } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { normalizeDateStringToYYYYMMDD } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';


const formSchema = z.object({
  // Roles
  isCliente: z.boolean().default(false),
  isFornecedor: z.boolean().default(false),
  isFuncionario: z.boolean().default(false),

  // Dados Principais
  tipoPessoa: z.enum(['pessoa_juridica', 'pessoa_fisica']),
  status: z.enum(['Ativo', 'Inativo']).default('Ativo'),
  name: z.string().optional(),
  dataNascFundacao: z.string().optional(),
  genero: z.string().optional(),
  
  // Fiscal
  razaoSocial: z.string().optional(),
  cpfCnpj: z.string().optional(),
  ie: z.string().optional(),
  im: z.string().optional(),
  cnae: z.string().optional(),

  // Endereço e Contato
  cep: z.string().optional(),
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  uf: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email({ message: "E-mail inválido." }).optional().or(z.literal('')),
  site: z.string().url({ message: "URL inválida." }).optional().or(z.literal('')),
  
  // Outras Informações
  observacoes: z.string().optional(),
  role: z.string().optional(), // Funcionario
  salario: z.coerce.number().optional(), // Funcionario
  admissionDate: z.string().optional(), // Funcionario
  dismissalDate: z.string().optional(), // Funcionario
  jornadaId: z.string().optional(), // Funcionario

  // Faturamento
  condicaoPagamentoPadrao: z.string().optional(),
  detalhesFaturamentoPadrao: z.string().optional(),
}).refine(data => {
    if (data.isFuncionario) {
        return !!data.jornadaId;
    }
    return true;
}, {
    message: "A jornada de trabalho é obrigatória para funcionários.",
    path: ['jornadaId'],
})
.refine(data => data.isCliente || data.isFornecedor || data.isFuncionario, {
    message: 'Selecione pelo menos uma função (Cliente, Fornecedor ou Funcionário).',
    path: ['isCliente'], // path to show the error
});


type PessoaFormData = z.infer<typeof formSchema>;

interface CreateEditPersonDialogProps {
  pessoaId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultRole?: { isCliente?: boolean; isFornecedor?: boolean; isFuncionario?: boolean; };
}

export function CreateEditPersonDialog({ pessoaId, open, onOpenChange, defaultRole }: CreateEditPersonDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const isEditMode = !!pessoaId;
  const [isLoadingData, setIsLoadingData] = useState(false);
  
  const jornadasQuery = useMemo(() => collection(firestore, 'db_jornadas_trabalho'), [firestore]);
  const { data: jornadasData } = useCollection<JornadaDeTrabalho>(jornadasQuery);

  const { register, handleSubmit, control, watch, formState: { errors, isSubmitting }, reset } = useForm<PessoaFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      tipoPessoa: 'pessoa_juridica',
      status: 'Ativo',
    }
  });
  
  const tipoPessoa = watch('tipoPessoa');
  const isFuncionario = watch('isFuncionario');
  const status = watch('status');

  useEffect(() => {
    if (open) {
      if (isEditMode && pessoaId) {
        const fetchPessoa = async () => {
          setIsLoadingData(true);
          try {
            const docRef = doc(firestore, 'db_pessoas', pessoaId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              const fetchedData = docSnap.data() as Pessoa;
              reset({
                ...fetchedData,
                status: fetchedData.status || 'Ativo',
                dataNascFundacao: normalizeDateStringToYYYYMMDD(fetchedData.dataNascFundacao),
                admissionDate: normalizeDateStringToYYYYMMDD(fetchedData.admissionDate),
                dismissalDate: normalizeDateStringToYYYYMMDD(fetchedData.dismissalDate),
              });
            } else {
              toast({ variant: "destructive", title: "Erro", description: "Cadastro não encontrado." });
              onOpenChange(false);
            }
          } catch (error) {
            toast({ variant: "destructive", title: "Erro ao carregar dados", description: "Não foi possível carregar o cadastro." });
            onOpenChange(false);
          } finally {
            setIsLoadingData(false);
          }
        };
        fetchPessoa();
      } else {
        const isFuncionarioDefault = defaultRole?.isFuncionario ?? false;
        reset({
          isCliente: defaultRole?.isCliente ?? !isFuncionarioDefault,
          isFornecedor: defaultRole?.isFornecedor ?? false,
          isFuncionario: isFuncionarioDefault,
          tipoPessoa: isFuncionarioDefault ? 'pessoa_fisica' : 'pessoa_juridica',
          status: 'Ativo',
          name: '',
          cpfCnpj: '',
          razaoSocial: '',
          ie: '',
          im: '',
          cnae: '',
          dataNascFundacao: '',
          genero: undefined,
          cep: '',
          logradouro: '',
          numero: '',
          complemento: '',
          bairro: '',
          cidade: '',
          uf: '',
          phone: '',
          email: '',
          site: '',
          observacoes: '',
          role: '',
          salario: undefined,
          admissionDate: '',
          dismissalDate: '',
          jornadaId: '',
          condicaoPagamentoPadrao: '',
          detalhesFaturamentoPadrao: '',
        });
      }
    }
  }, [open, isEditMode, pessoaId, firestore, onOpenChange, reset, toast, defaultRole]);

  const onSubmit = async (data: PessoaFormData) => {
    try {
      const payload: { [key: string]: any } = { ...data };

      Object.keys(payload).forEach(key => {
        if (payload[key as keyof typeof payload] === undefined) {
          delete payload[key as keyof typeof payload];
        }
      });

      const batch = writeBatch(firestore);
      
      if (isEditMode && pessoaId) {
        const docRef = doc(firestore, 'db_pessoas', pessoaId);
        batch.update(docRef, payload);
        toast({ title: 'Sucesso!', description: 'Cadastro atualizado com sucesso!' });
      } else {
        const newDocRef = doc(collection(firestore, 'db_pessoas'));
        batch.set(newDocRef, { ...payload, createdAt: serverTimestamp() });
        toast({ title: 'Sucesso!', description: 'Cadastro criado com sucesso!' });
      }

      await batch.commit();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar',
        description: error.message,
      });
    }
  };

  const renderContent = () => {
    if (isEditMode && isLoadingData) {
        return (
            <div className="p-6 space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-10 w-full" />
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                    <div className="space-y-4">
                        <Label>Funções do Cadastro</Label>
                        <div className="flex items-center space-x-6">
                            <div className="flex items-center space-x-2"><Controller name="isCliente" control={control} render={({ field }) => <Checkbox id="isCliente" checked={field.value} onCheckedChange={field.onChange} />} /><Label htmlFor="isCliente" className="font-normal">Cliente</Label></div>
                            <div className="flex items-center space-x-2"><Controller name="isFornecedor" control={control} render={({ field }) => <Checkbox id="isFornecedor" checked={field.value} onCheckedChange={field.onChange} />} /><Label htmlFor="isFornecedor" className="font-normal">Fornecedor</Label></div>
                            <div className="flex items-center space-x-2"><Controller name="isFuncionario" control={control} render={({ field }) => <Checkbox id="isFuncionario" checked={field.value} onCheckedChange={field.onChange} />} /><Label htmlFor="isFuncionario" className="font-normal">Funcionário</Label></div>
                        </div>
                        {errors.isCliente && <p className="text-xs text-red-500 mt-1">{errors.isCliente.message}</p>}
                    </div>

                    {isFuncionario && (
                        <div className="p-4 border rounded-lg space-y-4 bg-muted/30">
                            <h3 className="font-semibold text-foreground">Informações do Funcionário</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="role">Cargo</Label>
                                    <Input id="role" {...register("role")} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="admissionDate">Data de Admissão</Label>
                                    <Input id="admissionDate" type="date" {...register("admissionDate")} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="salario">Salário (R$)</Label>
                                    <Input id="salario" type="number" step="0.01" {...register("salario")} placeholder="0,00" />
                                    {errors.salario && <p className="text-xs text-red-500 mt-1">{errors.salario.message}</p>}
                                </div>
                                {status === 'Inativo' && (
                                    <div className="space-y-2">
                                        <Label htmlFor="dismissalDate">Data de Demissão</Label>
                                        <Input id="dismissalDate" type="date" {...register("dismissalDate")} />
                                        {errors.dismissalDate && <p className="text-xs text-red-500 mt-1">{errors.dismissalDate.message}</p>}
                                    </div>
                                )}
                                <div className="space-y-2 md:col-span-3">
                                    <Label htmlFor="jornadaId">Jornada de Trabalho</Label>
                                    <Controller
                                        name="jornadaId"
                                        control={control}
                                        render={({ field }) => (
                                            <Select onValueChange={field.onChange} value={field.value || ''}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecione uma jornada..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {jornadasData?.map(jornada => (
                                                        <SelectItem key={jornada.id} value={jornada.id}>{jornada.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                    {errors.jornadaId && <p className="text-xs text-red-500 mt-1">{errors.jornadaId.message}</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    <Tabs defaultValue="dados-principais" className="w-full">
                        <TabsList className="grid w-full grid-cols-5 bg-muted/60">
                            <TabsTrigger value="dados-principais"><User className="mr-2 h-4 w-4" />Dados Principais</TabsTrigger>
                            <TabsTrigger value="endereco"><MapPin className="mr-2 h-4 w-4" />Endereço e Contato</TabsTrigger>
                            <TabsTrigger value="fiscal"><Receipt className="mr-2 h-4 w-4" />Fiscal</TabsTrigger>
                            <TabsTrigger value="faturamento"><FileText className="mr-2 h-4 w-4" />Faturamento</TabsTrigger>
                            <TabsTrigger value="outras-informacoes"><Info className="mr-2 h-4 w-4" />Outras Informações</TabsTrigger>
                        </TabsList>
                        <TabsContent value="dados-principais" className="pt-6">
                            <div className="space-y-6">
                                <div className="grid grid-cols-3 gap-6">
                                    <div className="space-y-2">
                                        <Label>Tipo de pessoa</Label>
                                        <Controller name="tipoPessoa" control={control} render={({ field }) => ( <Select onValueChange={field.onChange} value={field.value}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pessoa_juridica">Pessoa Jurídica</SelectItem><SelectItem value="pessoa_fisica">Pessoa Física</SelectItem></SelectContent></Select>)} />
                                    </div>
                                    <div className="space-y-2 col-span-2">
                                        <Label>Situação cadastral</Label>
                                        <Controller name="status" control={control} render={({ field }) => ( <RadioGroup onValueChange={field.onChange} value={field.value} className="flex items-center space-x-4 pt-2"> <div className="flex items-center space-x-2"><RadioGroupItem value="Ativo" id="ativo" /><Label htmlFor="ativo" className="font-normal">Ativo</Label></div> <div className="flex items-center space-x-2"><RadioGroupItem value="Inativo" id="inativo" /><Label htmlFor="inativo" className="font-normal">Inativo</Label></div> </RadioGroup> )} />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="name">{tipoPessoa === 'pessoa_juridica' ? 'Nome Fantasia' : 'Nome Completo'}</Label>
                                    <Input id="name" {...register("name")} />
                                    {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label htmlFor="dataNascFundacao">Data de {tipoPessoa === 'pessoa_juridica' ? 'fundação' : 'nasc.'}</Label>
                                        <Input id="dataNascFundacao" type="date" {...register("dataNascFundacao")} />
                                        {errors.dataNascFundacao && <p className="text-xs text-red-500 mt-1">{errors.dataNascFundacao.message}</p>}
                                    </div>
                                     {tipoPessoa === 'pessoa_fisica' && (
                                        <div className="space-y-2">
                                            <Label>Gênero</Label>
                                            <Controller name="genero" control={control} render={({ field }) => ( <Select onValueChange={field.onChange} value={field.value}><SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger><SelectContent><SelectItem value="masculino">Masculino</SelectItem><SelectItem value="feminino">Feminino</SelectItem><SelectItem value="outro">Outro</SelectItem></SelectContent></Select> )}/>
                                        </div>
                                    )}
                                </div>

                            </div>
                        </TabsContent>
                        <TabsContent value="endereco" className="pt-6">
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="space-y-2 md:col-span-1"><Label htmlFor="cep">CEP</Label><Input id="cep" {...register("cep")} /></div>
                                    <div className="space-y-2 md:col-span-2"><Label htmlFor="logradouro">Logradouro</Label><Input id="logradouro" {...register("logradouro")} /></div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="space-y-2"><Label htmlFor="numero">Número</Label><Input id="numero" {...register("numero")} /></div>
                                    <div className="space-y-2"><Label htmlFor="complemento">Complemento</Label><Input id="complemento" {...register("complemento")} /></div>
                                    <div className="space-y-2"><Label htmlFor="bairro">Bairro</Label><Input id="bairro" {...register("bairro")} /></div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="space-y-2 md:col-span-2"><Label htmlFor="cidade">Cidade</Label><Input id="cidade" {...register("cidade")} /></div>
                                    <div className="space-y-2 md:col-span-1"><Label htmlFor="uf">UF</Label><Input id="uf" {...register("uf")} /></div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2"><Label htmlFor="phone">Telefone Principal</Label><Input id="phone" {...register("phone")} /></div>
                                    <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" {...register("email")} />{errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}</div>
                                </div>
                                <div className="space-y-2"><Label htmlFor="site">Site ou Perfil (URL)</Label><Input id="site" type="url" {...register("site")} placeholder="https://..." />{errors.site && <p className="text-xs text-red-500 mt-1">{errors.site.message}</p>}</div>
                            </div>
                        </TabsContent>
                         <TabsContent value="fiscal" className="pt-6">
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <Label htmlFor="cpfCnpj">{tipoPessoa === 'pessoa_juridica' ? 'CNPJ' : 'CPF'}</Label>
                                    <div className="flex items-center gap-2">
                                        <Input id="cpfCnpj" {...register("cpfCnpj")} />
                                        {tipoPessoa === 'pessoa_juridica' && <Button variant="outline" size="icon" type="button"><Search className="h-4 w-4" /></Button>}
                                    </div>
                                    {errors.cpfCnpj && <p className="text-xs text-red-500 mt-1">{errors.cpfCnpj.message}</p>}
                                </div>

                                {tipoPessoa === 'pessoa_juridica' && (
                                    <>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label htmlFor="razaoSocial">Razão Social</Label>
                                                <Input id="razaoSocial" {...register("razaoSocial")} />
                                                {errors.razaoSocial && <p className="text-xs text-red-500 mt-1">{errors.razaoSocial.message}</p>}
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="cnae">CNAE</Label>
                                                <Input id="cnae" {...register("cnae")} />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label htmlFor="ie">Inscrição Estadual (IE)</Label>
                                                <Input id="ie" {...register("ie")} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="im">Inscrição Municipal (IM)</Label>
                                                <Input id="im" {...register("im")} />
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </TabsContent>
                        <TabsContent value="faturamento" className="pt-6">
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <Label htmlFor="condicaoPagamentoPadrao">Condição de Pagamento Padrão</Label>
                                    <Input id="condicaoPagamentoPadrao" {...register("condicaoPagamentoPadrao")} placeholder="Ex: 30/60/90 DDL" />
                                    {errors.condicaoPagamentoPadrao && <p className="text-xs text-red-500 mt-1">{errors.condicaoPagamentoPadrao.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="detalhesFaturamentoPadrao">Detalhes de Faturamento Padrão</Label>
                                    <Textarea id="detalhesFaturamentoPadrao" {...register("detalhesFaturamentoPadrao")} placeholder="Informações que devem constar na NF, etc." />
                                    {errors.detalhesFaturamentoPadrao && <p className="text-xs text-red-500 mt-1">{errors.detalhesFaturamentoPadrao.message}</p>}
                                </div>
                            </div>
                        </TabsContent>
                        <TabsContent value="outras-informacoes" className="pt-6">
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <Label htmlFor="observacoes">Observações</Label>
                                    <Textarea id="observacoes" {...register("observacoes")} rows={10} />
                                </div>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </ScrollArea>
            <DialogFooter className="p-6 border-t">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
                <Button type="submit" disabled={isSubmitting || isLoadingData}>
                {(isSubmitting || isLoadingData) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? 'Salvar Alterações' : 'Salvar'}
                </Button>
            </DialogFooter>
        </form>
    );
  }
    
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">{isEditMode ? 'Editar Cadastro' : 'Novo Cadastro'}</DialogTitle>
          <DialogDescription>
            Preencha as informações abaixo. Um registro pode ser cliente, fornecedor e/ou funcionário.
          </DialogDescription>
        </DialogHeader>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
