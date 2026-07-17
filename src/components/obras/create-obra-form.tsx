'use client';

import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon, Info, MapPin, DollarSign, Loader2, Plus, FileText, Receipt } from 'lucide-react';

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
import { useFirestore, useUser, useCollection } from '@/firebase';
import { collection, serverTimestamp, query, where, doc, writeBatch } from 'firebase/firestore';
import type { Pessoa } from '@/lib/types';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";
import { useMemo, useState, useEffect } from 'react';
import { CreateEditPersonDialog } from '@/components/cadastros/pessoas/create-edit-person-dialog';
import { SearchableSelect } from '@/components/ui/searchable-select';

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

export function CreateObraForm() {
  const router = useRouter();
  const { toast } = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const [isClienteDialogOpen, setIsClienteDialogOpen] = useState(false);
  const [selectedCliente, setSelectedCliente] = useState<Pessoa | null>(null);

  const clientesQuery = useMemo(() => query(collection(firestore, 'db_pessoas'), where('isCliente', '==', true)), [firestore]);
  const { data: clientesData, isLoading: isLoadingClientes } = useCollection<Pessoa>(clientesQuery);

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
    watch,
    setValue,
  } = useForm<ObraFormData>({
    resolver: zodResolver(obraSchema),
    defaultValues: {
      status: 'planning',
      budget: 0,
    },
  });
  
  const watchedClienteName = watch('cliente');

  useEffect(() => {
    if (watchedClienteName && clientesData) {
      const cliente = clientesData.find(c => c.name === watchedClienteName);
      setSelectedCliente(cliente || null);
      if (cliente) {
        if (cliente.condicaoPagamentoPadrao) {
          setValue('condicaoPagamento', cliente.condicaoPagamentoPadrao, { shouldValidate: true });
        }
        if (cliente.detalhesFaturamentoPadrao) {
          setValue('detalhesFaturamento', cliente.detalhesFaturamentoPadrao, { shouldValidate: true });
        }
      }
    } else {
      setSelectedCliente(null);
    }
  }, [watchedClienteName, clientesData, setValue]);

  const onSubmit = async (data: ObraFormData) => {
    if (!user) {
      toast({ variant: 'destructive', title: 'Erro', description: 'Você precisa estar logado para criar uma obra.' });
      return;
    }

    try {
      const newObra = {
        ...data,
        startDate: format(data.startDate, 'yyyy-MM-dd'),
        endDate: format(data.endDate, 'yyyy-MM-dd'),
        members: {
          [user.uid]: 'owner'
        },
        createdAt: serverTimestamp(),
      };
      
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_obras'));
      batch.set(newDocRef, newObra);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Obra criada com sucesso!',
      });
      router.push('/dashboard/obras');
      router.refresh();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao criar obra',
        description: error.message,
      });
    }
  };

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
                                    <Label htmlFor="cliente-create-obra">Cliente</Label>
                                    <div className="flex items-center gap-2">
                                        <Controller
                                            name="cliente"
                                            control={control}
                                            render={({ field }) => (
                                                <SearchableSelect
                                                    id="cliente-create-obra"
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
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                    <Button type="button" variant="ghost" onClick={() => router.push('/dashboard/obras')}>Cancelar</Button>
                    <Button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary/90">
                         {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Salvar Obra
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
