'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon, Info, MapPin, Loader2, Plus, Receipt } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useFirestore, useCollection } from '@/firebase';
import { doc, collection, query, where, writeBatch, getDoc } from 'firebase/firestore';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";
import type { Obra, Pessoa, Transacao } from '@/lib/types';
import { Skeleton } from '../ui/skeleton';
import { parseDateString } from '@/lib/utils';
import { CreateEditPersonDialog } from '../cadastros/pessoas/create-edit-person-dialog';
import { SearchableSelect } from '../ui/searchable-select';

const obraSchema = z.object({
  name: z.string().min(3, { message: 'O nome da obra deve ter pelo menos 3 caracteres.' }),
  description: z.string().optional(),
  startDate: z.date({ required_error: 'A data de início é obrigatória.' }),
  endDate: z.date({ required_error: 'A previsão de conclusão é obrigatória.' }),
  status: z.enum(['planning', 'ongoing', 'completed', 'on-hold']),
  cliente: z.string().min(1, { message: "Selecione um cliente." }),
  budget: z.coerce.number().min(0, { message: "O orçamento não pode ser negativo." }).default(0),
  condicaoPagamento: z.string().min(1, { message: "A condição de pagamento é obrigatória." }),
  detalhesFaturamento: z.string().min(1, { message: "Os detalhes de faturamento são obrigatórios." }),
});

type ObraFormData = z.infer<typeof obraSchema>;

interface EditObraFormProps {
    obraId: string;
}

export function EditObraForm({ obraId }: EditObraFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const firestore = useFirestore();

  const [isObraLoading, setIsObraLoading] = useState(true);
  const [isClienteDialogOpen, setIsClienteDialogOpen] = useState(false);
  const [selectedCliente, setSelectedCliente] = useState<Pessoa | null>(null);

  const clientesQuery = useMemo(() => query(collection(firestore, 'db_pessoas'), where('isCliente', '==', true)), [firestore]);
  const { data: clientesData, isLoading: isLoadingClientes } = useCollection<Pessoa>(clientesQuery);

  const transactionsQuery = useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: allTransactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);

  const sortedClientes = useMemo(() => {
    if (!clientesData) return [];
    return [...clientesData].sort((a, b) => a.name.localeCompare(b.name));
  }, [clientesData]);

  const clienteOptions = useMemo(() => {
    if (!sortedClientes) return [];
    return sortedClientes.map(cliente => ({ value: cliente.name, label: cliente.name }));
  }, [sortedClientes]);


  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setValue,
  } = useForm<ObraFormData>({
    resolver: zodResolver(obraSchema),
  });

  const watchedClienteName = watch('cliente');

  useEffect(() => {
    if (watchedClienteName && clientesData) {
      const cliente = clientesData.find(c => c.name === watchedClienteName);
      setSelectedCliente(cliente || null);
    } else {
      setSelectedCliente(null);
    }
  }, [watchedClienteName, clientesData]);
  
  useEffect(() => {
    if (!obraId || !firestore) return;

    const fetchObra = async () => {
        setIsObraLoading(true);
        try {
            const obraRef = doc(firestore, 'db_obras', obraId);
            const docSnap = await getDoc(obraRef);
            if (docSnap.exists()) {
                const data = docSnap.data() as Obra;
                reset({
                    name: data.name,
                    description: data.description || '',
                    startDate: parseDateString(data.startDate),
                    endDate: parseDateString(data.endDate),
                    status: data.status,
                    cliente: data.cliente,
                    budget: data.budget,
                    condicaoPagamento: data.condicaoPagamento,
                    detalhesFaturamento: data.detalhesFaturamento,
                });
            } else {
                toast({ variant: 'destructive', title: 'Erro', description: 'Obra não encontrada.' });
            }
        } catch (error) {
            toast({ variant: 'destructive', title: 'Erro ao carregar dados', description: 'Não foi possível carregar os dados da obra.' });
        } finally {
            setIsObraLoading(false);
        }
    };

    fetchObra();
  }, [obraId, firestore, reset, toast]);

  useEffect(() => {
    if (allTransactions && !isObraLoading) {
      const totalRevenue = allTransactions
        .filter(t => 
            (t.obraId === obraId || t.workId === obraId) && 
            t.type && 
            t.type.toLowerCase() === 'revenue'
        )
        .reduce((sum, t) => sum + (t.value || t.amount || 0), 0);

      const currentBudget = watch('budget');
      if (totalRevenue > 0 && totalRevenue !== currentBudget) {
        setValue('budget', totalRevenue, { shouldValidate: true, shouldDirty: true });
      }
    }
  }, [allTransactions, obraId, setValue, isObraLoading, watch]);


  const onSubmit = async (data: ObraFormData) => {
    if (!obraId) return;
    try {
      const obraRef = doc(firestore, 'db_obras', obraId);
      const updatedObra = {
        ...data,
        startDate: format(data.startDate, 'yyyy-MM-dd'),
        endDate: format(data.endDate, 'yyyy-MM-dd'),
      };
      
      const batch = writeBatch(firestore);
      batch.update(obraRef, updatedObra as any);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Obra atualizada com sucesso!',
      });
      router.push(`/dashboard/obras/${obraId}`);
      router.refresh();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao atualizar obra',
        description: error.message,
      });
    }
  };

  if (isObraLoading || isLoadingTransactions) {
      return (
          <Card>
              <CardContent className="pt-6 space-y-6">
                  <Skeleton className="h-10 w-full" />
                  <div className="grid grid-cols-3 gap-6">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                  <Skeleton className="h-24 w-full" />
              </CardContent>
              <CardFooter className="flex justify-end gap-2">
                  <Skeleton className="h-10 w-24" />
                  <Skeleton className="h-10 w-24" />
              </CardFooter>
          </Card>
      )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
        <Card className="border-none shadow-none">
            <Tabs defaultValue="info" className="w-full">
                <CardContent className="p-0">
                    <TabsList className="grid w-full grid-cols-3 mb-6 bg-muted">
                        <TabsTrigger value="info"><Info className="mr-2 h-4 w-4" /> Informações Gerais</TabsTrigger>
                        <TabsTrigger value="faturamento"><Receipt className="mr-2 h-4 w-4" /> Fiscal e Faturamento</TabsTrigger>
                        <TabsTrigger value="address" disabled><MapPin className="mr-2 h-4 w-4" /> Endereço</TabsTrigger>
                    </TabsList>
                    <TabsContent value="info">
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nome da Obra</Label>
                                    <Input id="name" placeholder="Ex: Residencial Vista Verde" {...register('name')} />
                                    {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cliente-edit-obra">Cliente</Label>
                                    <div className="flex items-center gap-2">
                                        <Controller
                                            name="cliente"
                                            control={control}
                                            render={({ field }) => (
                                                <SearchableSelect
                                                    id="cliente-edit-obra"
                                                    options={clienteOptions}
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    placeholder={isLoadingClientes ? "Carregando..." : "Selecione um cliente"}
                                                />
                                            )}
                                        />
                                        <Button type="button" variant="outline" size="icon" onClick={() => setIsClienteDialogOpen(true)}><Plus className="h-4 w-4" /></Button>
                                    </div>
                                    {errors.cliente && <p className="text-xs text-red-500 mt-1">{errors.cliente.message}</p>}
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="startDate">Data de Início</Label>
                                    <Controller
                                        name="startDate"
                                        control={control}
                                        render={({ field }) => (
                                            <Popover>
                                            <PopoverTrigger asChild>
                                                <Button
                                                variant={'outline'}
                                                className={cn(
                                                    'w-full justify-start text-left font-normal',
                                                    !field.value && 'text-muted-foreground'
                                                )}
                                                >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {field.value ? format(field.value, 'dd/MM/yyyy', { locale: ptBR }) : <span>Selecione a data</span>}
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-auto p-0">
                                                <Calendar
                                                mode="single"
                                                selected={field.value}
                                                onSelect={field.onChange}
                                                locale={ptBR}
                                                initialFocus
                                                />
                                            </PopoverContent>
                                            </Popover>
                                        )}
                                    />
                                    {errors.startDate && <p className="text-xs text-red-500 mt-1">{errors.startDate.message}</p>}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="endDate">Previsão de Conclusão</Label>
                                    <Controller
                                        name="endDate"
                                        control={control}
                                        render={({ field }) => (
                                            <Popover>
                                            <PopoverTrigger asChild>
                                                <Button
                                                variant={'outline'}
                                                className={cn(
                                                    'w-full justify-start text-left font-normal',
                                                    !field.value && 'text-muted-foreground'
                                                )}
                                                >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {field.value ? format(field.value, 'dd/MM/yyyy', { locale: ptBR }) : <span>Selecione a data</span>}
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-auto p-0">
                                                <Calendar
                                                mode="single"
                                                selected={field.value}
                                                onSelect={field.onChange}
                                                locale={ptBR}
                                                initialFocus
                                                />
                                            </PopoverContent>
                                            </Popover>
                                        )}
                                    />
                                    {errors.endDate && <p className="text-xs text-red-500 mt-1">{errors.endDate.message}</p>}
                                </div>
                                
                                <div className="space-y-2">
                                    <Label htmlFor="status">Status</Label>
                                    <Controller
                                        name="status"
                                        control={control}
                                        render={({ field }) => (
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecione o status" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="planning">Planejamento</SelectItem>
                                                    <SelectItem value="ongoing">Em Andamento</SelectItem>
                                                    <SelectItem value="completed">Concluída</SelectItem>
                                                    <SelectItem value="on-hold">Em Espera</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                    {errors.status && <p className="text-xs text-red-500 mt-1">{errors.status.message}</p>}
                                </div>
                            </div>
                            
                            <div className="space-y-2">
                                <Label htmlFor="description">Descrição / Escopo</Label>
                                <Textarea
                                    id="description"
                                    placeholder="Descreva o escopo principal da obra..."
                                    {...register('description')}
                                    rows={4}
                                />
                                {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>}
                            </div>
                        </div>
                    </TabsContent>
                    <TabsContent value="faturamento">
                         <div className="space-y-6">
                            {selectedCliente ? (
                                <Card className="bg-muted/30">
                                    <CardHeader>
                                        <CardTitle className="text-base">Dados Fiscais do Cliente</CardTitle>
                                        <CardDescription>{selectedCliente.name}</CardDescription>
                                    </CardHeader>
                                    <CardContent className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                                        <div className="flex justify-between"><span className="text-muted-foreground">CNPJ/CPF:</span> <span className="font-medium">{selectedCliente.cpfCnpj || 'N/A'}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Razão Social:</span> <span className="font-medium">{selectedCliente.razaoSocial || 'N/A'}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Inscrição Estadual:</span> <span className="font-medium">{selectedCliente.ie || 'N/A'}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Inscrição Municipal:</span> <span className="font-medium">{selectedCliente.im || 'N/A'}</span></div>
                                    </CardContent>
                                </Card>
                            ) : (
                                <div className="text-center text-sm text-muted-foreground p-4 border rounded-md">
                                    Selecione um cliente na aba &quot;Informações Gerais&quot; para ver seus dados fiscais.
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="budget">Orçamento (R$)</Label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">R$</span>
                                        <Input id="budget" type="number" step="0.01" {...register("budget")} placeholder="0,00" className="pl-9"/>
                                    </div>
                                    {errors.budget && <p className="text-xs text-red-500 mt-1">{errors.budget.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="condicaoPagamento">Condição de Pagamento</Label>
                                    <Input id="condicaoPagamento" placeholder="Ex: 30/60/90 dias" {...register('condicaoPagamento')} />
                                    {errors.condicaoPagamento && <p className="text-xs text-red-500 mt-1">{errors.condicaoPagamento.message}</p>}
                                </div>
                            </div>
                             <div className="space-y-2">
                                <Label htmlFor="detalhesFaturamento">Detalhes do Faturamento</Label>
                                <Textarea
                                    id="detalhesFaturamento"
                                    placeholder="Informações sobre notas fiscais, datas de faturamento, etc."
                                    {...register('detalhesFaturamento')}
                                    rows={4}
                                />
                                {errors.detalhesFaturamento && <p className="text-xs text-red-500 mt-1">{errors.detalhesFaturamento.message}</p>}
                            </div>
                         </div>
                    </TabsContent>
                    <TabsContent value="address">
                        <div className="text-center text-muted-foreground p-8 border rounded-lg">A seção de Endereço será implementada em breve.</div>
                    </TabsContent>
                </CardContent>
                <CardFooter className="flex justify-end gap-2 mt-8">
                    <Button type="button" variant="ghost" onClick={() => router.push(`/dashboard/obras/${obraId}`)}>Cancelar</Button>
                    <Button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary/90">
                         {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Salvar Alterações
                    </Button>
                </CardFooter>
            </Tabs>
        </Card>
        <CreateEditPersonDialog
            open={isClienteDialogOpen}
            onOpenChange={setIsClienteDialogOpen}
            defaultRole={{ isCliente: true, isFornecedor: false, isFuncionario: false }}
        />
    </form>
  );
}
