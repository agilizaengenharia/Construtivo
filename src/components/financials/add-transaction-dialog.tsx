'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCollection, useFirestore } from '@/firebase';
import { collection, serverTimestamp, doc, writeBatch, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { Loader2, Plus, X, Info } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState, useMemo, useRef } from 'react';
import type { TransactionType, Obra, Categoria, Pessoa, FormaDePagamento, Transacao, CentroDeCusto } from '@/lib/types';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea } from '../ui/textarea';
import { Checkbox } from '../ui/checkbox';
import { ScrollArea } from '../ui/scroll-area';
import { CreateCategoriaDialog } from '../cadastros/categorias/create-categoria-dialog';
import { CreateEditPersonDialog } from '../cadastros/pessoas/create-edit-person-dialog';
import { CreateFormaDialog } from '../cadastros/formas-de-pagamento/create-forma-dialog';
import { Progress } from '../ui/progress';
import { SearchableSelect } from '../ui/searchable-select';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';

const formSchema = z.object({
  description: z.string().min(3, "Descrição muito curta."),
  dueDate: z.string().min(1, 'A data de vencimento é obrigatória.'),
  amount: z.coerce.number().positive("O valor total deve ser positivo."),
  category: z.string().optional(),
  fornecedor_cliente: z.string().optional(),
  formaDePagamento: z.string().optional(),
  numeroParcelas: z.coerce.number().int().min(1).optional(),
  isPaid: z.boolean().default(false),
  paymentDate: z.string().optional(),
  obs: z.string().optional(),
  rateioType: z.enum(['obra', 'centro_custo']).default('obra'),
  rateioObras: z.array(z.object({
    obraId: z.string().min(1, 'A obra é obrigatória.'),
    percentual: z.coerce.number().min(0, "Percentual >= 0").max(100, "Percentual <= 100"),
  })),
  rateioCentros: z.array(z.object({
    centroId: z.string().min(1, 'O centro de custo é obrigatório.'),
    percentual: z.coerce.number().min(0, "Percentual >= 0").max(100, "Percentual <= 100"),
  })),
}).refine(data => {
    if (data.isPaid && !data.paymentDate) {
        return false;
    }
    return true;
}, {
    message: "A data de pagamento é obrigatória se a transação estiver paga.",
    path: ["paymentDate"],
}).superRefine((data, ctx) => {
    if (data.rateioType === 'obra') {
        if (data.rateioObras.length === 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Adicione pelo menos um rateio para obra.",
                path: ["rateioObras"],
            });
        } else {
            const totalPercent = data.rateioObras.reduce((sum, item) => sum + item.percentual, 0);
            if (Math.abs(totalPercent - 100) > 0.01) {
                 ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "A soma dos percentuais para obras deve ser 100%.",
                    path: ["rateioObras"],
                });
            }
        }
    } else if (data.rateioType === 'centro_custo') {
        if (data.rateioCentros.length === 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Adicione pelo menos um rateio para centro de custo.",
                path: ["rateioCentros"],
            });
        } else {
            const totalPercent = data.rateioCentros.reduce((sum, item) => sum + item.percentual, 0);
             if (Math.abs(totalPercent - 100) > 0.01) {
                 ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "A soma dos percentuais para centros de custo deve ser 100%.",
                    path: ["rateioCentros"],
                });
            }
        }
    }
});


type TransactionFormData = z.infer<typeof formSchema>;

interface AddTransactionDialogProps {
    obraId?: string;
    type: TransactionType;
    trigger?: React.ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export function AddTransactionDialog({ obraId, type, trigger, open, onOpenChange }: AddTransactionDialogProps) {
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = useState(false);
  const [isCategoriaDialogOpen, setIsCategoriaDialogOpen] = useState(false);
  const [isPessoaDialogOpen, setIsPessoaDialogOpen] = useState(false);
  const [isFormaDialogOpen, setIsFormaDialogOpen] = useState(false);

  const [confirmationData, setConfirmationData] = useState<{data: TransactionFormData, duplicates: Transacao[]} | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const firestore = useFirestore();

  const isControllable = open !== undefined && onOpenChange !== undefined;
  const isOpen = isControllable ? open : internalOpen;
  const setIsOpen = isControllable ? onOpenChange! : setInternalOpen;

  // Data fetching
  const obrasQuery = useMemo(() => collection(firestore, "db_obras"), [firestore]);
  const { data: obrasData } = useCollection<Obra>(obrasQuery);
  const categoriasQuery = useMemo(() => collection(firestore, "db_categorias"), [firestore]);
  const { data: categoriasData } = useCollection<Categoria>(categoriasQuery);
  const pessoasQuery = useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData } = useCollection<Pessoa>(pessoasQuery);
  const formasPagamentoQuery = useMemo(() => collection(firestore, "db_formas"), [firestore]);
  const { data: formasPagamentoData } = useCollection<FormaDePagamento>(formasPagamentoQuery);
  const centrosCustoQuery = useMemo(() => collection(firestore, "db_centrodecusto"), [firestore]);
  const { data: centrosCustoData } = useCollection<CentroDeCusto>(centrosCustoQuery);


  const { control, register, handleSubmit, formState: { errors }, reset, watch, setValue, getValues } = useForm<TransactionFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      isPaid: false,
      rateioType: 'obra',
      rateioObras: obraId ? [{ obraId, percentual: 100 }] : [],
      rateioCentros: [],
      numeroParcelas: 1,
    }
  });

  const { fields: obraFields, append: appendObra, remove: removeObra } = useFieldArray({ control, name: "rateioObras" });
  const { fields: centroFields, append: appendCentro, remove: removeCentro } = useFieldArray({ control, name: "rateioCentros" });
  
  const rateioType = watch('rateioType');
  const watchedRateioObras = watch('rateioObras');
  const watchedRateioCentros = watch('rateioCentros');
  const totalAmount = watch('amount');

  const totalRateioPercent = useMemo(() => {
    const items = rateioType === 'obra' ? watchedRateioObras : watchedRateioCentros;
    if (!items) return 0;
    return items.reduce((acc, item) => acc + (item.percentual || 0), 0);
  }, [watchedRateioObras, watchedRateioCentros, rateioType]);
  
  const handleRateioPercentChange = (type: 'obra' | 'centro_custo', changedIndex: number, newValue: string) => {
    const listName = type === 'obra' ? 'rateioObras' : 'rateioCentros';
    const currentItems = getValues(listName);
    const numItems = currentItems.length;

    let newPercent = parseFloat(newValue.replace(',', '.')) || 0;
    if (isNaN(newPercent) || newPercent < 0) newPercent = 0;
    if (newPercent > 100) newPercent = 100;
    
    if (numItems <= 1) {
        setValue(`${listName}.${changedIndex}.percentual`, newPercent, { shouldValidate: true });
        return;
    }

    const remainingTotal = 100 - newPercent;
    let sumOfOthers = 0;
    for(let i=0; i<numItems; i++) {
        if(i !== changedIndex) sumOfOthers += currentItems[i].percentual || 0;
    }

    currentItems.forEach((item, index) => {
      if (index === changedIndex) {
        setValue(`${listName}.${index}.percentual`, newPercent, { shouldValidate: true });
      } else {
        let newShare = 0;
        if (sumOfOthers > 0) {
          const proportion = (item.percentual || 0) / sumOfOthers;
          newShare = remainingTotal * proportion;
        } else {
          newShare = remainingTotal / (numItems - 1);
        }
        setValue(`${listName}.${index}.percentual`, newShare, { shouldValidate: true });
      }
    });
  };

  const handleRateioValueChange = (type: 'obra' | 'centro_custo', changedIndex: number, newValue: string) => {
    if (!totalAmount || totalAmount <= 0) return;
    const numericValue = parseFloat(newValue.replace(/[^0-9,-]+/g,"").replace(',', '.')) || 0;
    const newPercent = (numericValue / totalAmount) * 100;
    handleRateioPercentChange(type, changedIndex, newPercent.toString());
  };


  const handleAddRateio = () => {
    const fields = rateioType === 'obra' ? obraFields : centroFields;
    const appendFn = rateioType === 'obra' ? appendObra : appendCentro;
    const listName = rateioType === 'obra' ? 'rateioObras' : 'rateioCentros';
    
    const newCount = fields.length + 1;
    const equalShare = 100 / newCount;
    fields.forEach((_, index) => {
        setValue(`${listName}.${index}.percentual`, equalShare, { shouldValidate: true });
    });
    const newItem = rateioType === 'obra' ? { obraId: '', percentual: equalShare } : { centroId: '', percentual: equalShare };
    appendFn(newItem as any);
  };
  
  const handleRemoveRateio = (indexToRemove: number) => {
    const removeFn = rateioType === 'obra' ? removeObra : removeCentro;
    removeFn(indexToRemove);
  };
  
  const prevObraFieldsLength = useRef(obraFields.length);
  useEffect(() => {
    const newCount = obraFields.length;
    if (newCount > 0 && newCount < prevObraFieldsLength.current) {
        const equalShare = 100 / newCount;
        obraFields.forEach((_, index) => {
            setValue(`rateioObras.${index}.percentual`, equalShare, { shouldValidate: true });
        });
    }
    prevObraFieldsLength.current = newCount;
  }, [obraFields.length, setValue]);
  
  const prevCentroFieldsLength = useRef(centroFields.length);
  useEffect(() => {
    const newCount = centroFields.length;
    if (newCount > 0 && newCount < prevCentroFieldsLength.current) {
        const equalShare = 100 / newCount;
        centroFields.forEach((_, index) => {
            setValue(`rateioCentros.${index}.percentual`, equalShare, { shouldValidate: true });
        });
    }
    prevCentroFieldsLength.current = newCount;
  }, [centroFields.length, setValue]);
  
  const sortedObras = useMemo(() => 
    obrasData?.slice().sort((a, b) => a.name.localeCompare(b.name)) || [], 
  [obrasData]);
  
  const sortedCentros = useMemo(() => 
    centrosCustoData?.slice().sort((a, b) => a.name.localeCompare(b.name)) || [], 
  [centrosCustoData]);
  
  const sortedFormasPagamento = useMemo(() =>
    formasPagamentoData?.slice().sort((a, b) => a.name.localeCompare(b.name)) || [],
  [formasPagamentoData]);

  const contactList = useMemo(() => {
    if (!pessoasData) return [];
    let list;
    if (type === 'revenue') {
        list = pessoasData.filter(p => p.isCliente);
    } else {
        list = pessoasData.filter(p => p.isFornecedor);
    }
    return list.slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [pessoasData, type]);

  const categoryOptions = useMemo(() => {
    if (!categoriasData) return [];
    return categoriasData
      .filter(c => {
        const typeLower = String(c.type || '').toLowerCase();
        if (type === 'revenue') {
          return typeLower === 'receita' || typeLower === 'revenue' || !c.type;
        }
        return typeLower === 'despesa' || typeLower === 'expense' || !c.type;
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(c => ({ value: c.id, label: c.name }));
  }, [categoriasData, type]);

  const watchIsPaid = watch("isPaid");

  useEffect(() => {
    if (watchIsPaid) {
      const paymentDate = watch('paymentDate');
      if (!paymentDate) {
        const today = new Date().toISOString().split('T')[0];
        setValue('paymentDate', today);
      }
    }
  }, [watchIsPaid, watch, setValue]);

  const executeSave = async (data: TransactionFormData) => {
    setIsProcessing(true);
    try {
      const batch = writeBatch(firestore);
      const totalAmount = data.amount;

      if (data.rateioType === 'obra') {
        data.rateioObras.forEach(rateio => {
          const newDocRef = doc(collection(firestore, 'db_transactions'));
          const dateObj = new Date(data.dueDate.replace(/-/g, '/'));
          const transactionAmount = totalAmount * (rateio.percentual / 100);

          const transactionData: { [key: string]: any } = {
              description: data.description,
              date: Timestamp.fromDate(new Date(dateObj.setHours(0,0,0,0))),
              type: type.toUpperCase(),
              categoryId: data.category,
              paymentMethodId: data.formaDePagamento,
              numeroParcelas: data.numeroParcelas,
              observation: data.obs,
              workId: rateio.obraId,
              value: transactionAmount,
              status: data.isPaid ? 'PAID' : 'PENDING',
              paidValue: data.isPaid ? transactionAmount : 0,
              paymentDate: data.isPaid ? data.paymentDate : null,
              createdAt: serverTimestamp(),
          };
          if (type === 'revenue') transactionData.clientId = data.fornecedor_cliente;
          else transactionData.supplierId = data.fornecedor_cliente;
          Object.keys(transactionData).forEach(key => (transactionData[key] === undefined) && delete transactionData[key]);
          batch.set(newDocRef, transactionData);
        });
      } else { // Centro de Custo
        data.rateioCentros.forEach(rateio => {
          const newDocRef = doc(collection(firestore, 'db_transactions'));
          const dateObj = new Date(data.dueDate.replace(/-/g, '/'));
          const transactionAmount = totalAmount * (rateio.percentual / 100);

          const transactionData: { [key: string]: any } = {
              description: data.description,
              date: Timestamp.fromDate(new Date(dateObj.setHours(0,0,0,0))),
              type: type.toUpperCase(),
              categoryId: data.category,
              paymentMethodId: data.formaDePagamento,
              numeroParcelas: data.numeroParcelas,
              observation: data.obs,
              costCenterId: rateio.centroId,
              value: transactionAmount,
              status: data.isPaid ? 'PAID' : 'PENDING',
              paidValue: data.isPaid ? transactionAmount : 0,
              paymentDate: data.isPaid ? data.paymentDate : null,
              createdAt: serverTimestamp(),
          };
          if (type === 'revenue') transactionData.clientId = data.fornecedor_cliente;
          else transactionData.supplierId = data.fornecedor_cliente;
          Object.keys(transactionData).forEach(key => (transactionData[key] === undefined) && delete transactionData[key]);
          batch.set(newDocRef, transactionData);
        });
      }


      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: `Transação(ões) registrada(s) com sucesso!`,
      });
      setIsOpen(false);
    } catch (error: any) {
       toast({
        variant: 'destructive',
        title: 'Erro ao registrar transação',
        description: error.message,
      });
    } finally {
        setIsProcessing(false);
        setConfirmationData(null);
    }
  };

  const onSubmit = async (data: TransactionFormData) => {
    setIsProcessing(true);
    const { amount, dueDate, fornecedor_cliente } = data;
    if (!amount || !dueDate || !fornecedor_cliente || amount <= 0) {
        await executeSave(data);
        return;
    }

    try {
        const dateObj = new Date(dueDate.replace(/-/g, '/'));
        const startOfDay = Timestamp.fromDate(new Date(dateObj.setHours(0, 0, 0, 0)));

        const q = query(
          collection(firestore, 'db_transactions'),
          where('date', '==', startOfDay),
        );
        const querySnapshot = await getDocs(q);
        const found: Transacao[] = [];
        querySnapshot.forEach((doc) => {
            const t = doc.data() as Transacao;
            const isSameAmount = Math.abs((t.value ?? t.amount ?? 0) - amount) < 0.01;
            const tContactId = String(t.type).toLowerCase() === 'revenue' 
                ? t.clientId ?? t.fornecedor_cliente 
                : t.supplierId ?? t.fornecedor_cliente;
            const isSameContact = tContactId === fornecedor_cliente;

            if (isSameAmount && isSameContact) {
                found.push({ id: doc.id, ...t });
            }
        });
        
        if (found.length > 0) {
            setConfirmationData({ data, duplicates: found });
        } else {
            await executeSave(data);
        }
    } catch (error) {
        console.error("Error checking for duplicates:", error);
        toast({
            variant: "destructive",
            title: "Erro ao verificar duplicatas",
            description: "Ocorreu um erro ao verificar por lançamentos duplicados."
        });
    } finally {
      setIsProcessing(false);
    }
  };
  
  useEffect(() => {
    if(isOpen) {
      reset({
        isPaid: false,
        dueDate: new Date().toISOString().split('T')[0],
        rateioType: 'obra',
        rateioObras: obraId ? [{ obraId: obraId, percentual: 100 }] : [],
        rateioCentros: [],
        numeroParcelas: 1,
      });
      setConfirmationData(null);
      setIsProcessing(false);
    }
  }, [isOpen, reset, type, obraId]);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => { if (!isProcessing) setIsOpen(open); }}>
        {!isControllable && trigger && (
          <DialogTrigger asChild>
            {trigger}
          </DialogTrigger>
        )}
        <DialogContent
          className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col"
          onInteractOutside={(e) => {
            if (confirmationData) {
              e.preventDefault();
            }
          }}
        >
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle className="font-headline text-2xl">Nova Transação</DialogTitle>
            <DialogDescription>
              Preencha os detalhes do lançamento financeiro.
            </DialogDescription>
          </DialogHeader>
          
            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
                <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                    
                    <div className="space-y-2">
                    <Label htmlFor="description">Descrição *</Label>
                    <Input id="description" {...register("description")} />
                    {errors.description && <p className="text-xs text-red-500">{errors.description.message}</p>}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                        <Label htmlFor="dueDate">Vencimento *</Label>
                        <Input id="dueDate" type="date" {...register('dueDate')} />
                        {errors.dueDate && <p className="text-xs text-red-500">{errors.dueDate.message}</p>}
                    </div>
                        <div className="space-y-2">
                        <Label htmlFor="amount">Valor Total *</Label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">R$</span>
                            <Input id="amount" type="number" step="0.01" {...register("amount")} placeholder="0,00" className="pl-9"/>
                        </div>
                        {errors.amount && <p className="text-xs text-red-500">{errors.amount.message}</p>}
                    </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label>Tipo de Transação</Label>
                            <Input value={type === 'expense' ? 'Despesa' : 'Receita'} disabled />
                        </div>
                        <div className="space-y-2">
                            <Label>Categoria</Label>
                            <div className="flex items-center gap-2">
                            <Controller
                                name="category"
                                control={control}
                                render={({ field }) => (
                                    <SearchableSelect
                                        id="category-select-add"
                                        options={categoryOptions}
                                        value={field.value}
                                        onChange={field.onChange}
                                        placeholder="Selecione ou digite..."
                                    />
                                )}
                            />
                            <Button type="button" variant="outline" size="icon" onClick={() => setIsCategoriaDialogOpen(true)}><Plus className="h-4 w-4" /></Button>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>{type === 'revenue' ? 'Cliente' : 'Fornecedor'}</Label>
                            <div className="flex items-center gap-2">
                            <Controller
                                name="fornecedor_cliente"
                                control={control}
                                render={({ field }) => (
                                    <SearchableSelect
                                        id="contact-select-add"
                                        options={contactList.map(c => ({ value: c.id, label: c.name }))}
                                        value={field.value}
                                        onChange={field.onChange}
                                        placeholder="Selecione ou digite..."
                                    />
                                )}
                                />
                            <Button type="button" variant="outline" size="icon" onClick={() => setIsPessoaDialogOpen(true)}><Plus className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                        <div className="space-y-2">
                            <Label>Forma de Pagamento</Label>
                            <div className="flex items-center gap-2">
                            <Controller
                                name="formaDePagamento"
                                control={control}
                                render={({ field }) => (
                                    <SearchableSelect
                                        id="payment-method-select-add"
                                        options={sortedFormasPagamento.map(f => ({ value: f.id, label: f.name }))}
                                        value={field.value}
                                        onChange={field.onChange}
                                        placeholder="Selecione ou digite..."
                                    />
                                )}
                                />
                                <Button type="button" variant="outline" size="icon" onClick={() => setIsFormaDialogOpen(true)}><Plus className="h-4 w-4" /></Button>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="numeroParcelas">Nº de Parcelas</Label>
                            <Input id="numeroParcelas" type="number" {...register('numeroParcelas')} />
                        </div>
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <div className="flex items-center h-10 space-x-2">
                                <Controller
                                    name="isPaid"
                                    control={control}
                                    render={({ field }) => (
                                        <Checkbox id="isPaid" checked={field.value} onCheckedChange={field.onChange} />
                                    )}
                                    />
                                <Label htmlFor="isPaid" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                                    Marcar como {type === 'revenue' ? 'recebido' : 'pago'}
                                </Label>
                            </div>
                        </div>
                    </div>
                    {watchIsPaid && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="md:col-start-2 space-y-2">
                            <Label htmlFor="paymentDate">Data de Pagamento</Label>
                            <Input id="paymentDate" type="date" {...register('paymentDate')} />
                            {errors.paymentDate && <p className="text-xs text-red-500 mt-1">{errors.paymentDate.message}</p>}
                            </div>
                        </div>
                    )}
                    
                    <div className="space-y-2">
                        <Label>Tipo de Rateio</Label>
                        <Controller
                            name="rateioType"
                            control={control}
                            render={({ field }) => (
                                <RadioGroup onValueChange={field.onChange} value={field.value} className="flex gap-4">
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="obra" id="rateio-obra" />
                                        <Label htmlFor="rateio-obra" className="font-normal">Por Obra</Label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="centro_custo" id="rateio-centro" />
                                        <Label htmlFor="rateio-centro" className="font-normal">Por Centro de Custo</Label>
                                    </div>
                                </RadioGroup>
                            )}
                        />
                    </div>
                    
                    {rateioType === 'obra' && (
                        <div className="space-y-4 rounded-lg border p-4">
                            <Label className="text-base font-semibold">Rateio por Obras</Label>
                            {obraFields.map((item, index) => (
                                <div key={item.id} className="grid grid-cols-[1fr_100px_120px_auto] gap-2 items-center">
                                    <Controller name={`rateioObras.${index}.obraId`} control={control} render={({ field }) => (
                                        <SearchableSelect id={`obra-select-add-${index}`} options={sortedObras.map(o => ({ value: o.id, label: o.name }))} value={field.value} onChange={field.onChange} placeholder="Selecione a obra..." />
                                    )} />
                                    <div className="relative">
                                    <Input type="number" placeholder="0.00" value={watchedRateioObras?.[index]?.percentual?.toFixed(2) || ''} onChange={(e) => handleRateioPercentChange('obra', index, e.target.value)} />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                                    </div>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-muted-foreground">R$</span>
                                        <Input type="text" value={(totalAmount * ((watchedRateioObras?.[index]?.percentual || 0) / 100)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} onChange={(e) => handleRateioValueChange('obra', index, e.target.value)} className="pl-8 text-right" disabled={!totalAmount || totalAmount <= 0} />
                                    </div>
                                    <Button type="button" variant="ghost" size="icon" onClick={() => removeObra(index)}><X className="h-4 w-4 text-muted-foreground"/></Button>
                                </div>
                            ))}
                            <Button type="button" variant="outline" className="w-full" onClick={() => handleAddRateio()}><Plus className="mr-2 h-4 w-4"/> Adicionar Rateio</Button>
                            <div className="flex items-center gap-4 pt-2">
                            <Progress value={totalRateioPercent} />
                            <span className="text-sm font-medium text-muted-foreground">{Math.round(totalRateioPercent)}%</span>
                            </div>
                            {errors.rateioObras && <p className="text-xs text-red-500">{errors.rateioObras.message || errors.rateioObras.root?.message}</p>}
                        </div>
                    )}
                    
                    {rateioType === 'centro_custo' && (
                        <div className="space-y-4 rounded-lg border p-4">
                            <Label className="text-base font-semibold">Rateio por Centros de Custo</Label>
                             {centroFields.map((item, index) => (
                                <div key={item.id} className="grid grid-cols-[1fr_100px_120px_auto] gap-2 items-center">
                                    <Controller name={`rateioCentros.${index}.centroId`} control={control} render={({ field }) => (
                                        <SearchableSelect id={`centro-select-add-${index}`} options={sortedCentros.map(o => ({ value: o.id, label: o.name }))} value={field.value} onChange={field.onChange} placeholder="Selecione o centro..." />
                                    )} />
                                    <div className="relative">
                                    <Input type="number" placeholder="0.00" value={watchedRateioCentros?.[index]?.percentual?.toFixed(2) || ''} onChange={(e) => handleRateioPercentChange('centro_custo', index, e.target.value)} />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                                    </div>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-muted-foreground">R$</span>
                                        <Input type="text" value={(totalAmount * ((watchedRateioCentros?.[index]?.percentual || 0) / 100)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} onChange={(e) => handleRateioValueChange('centro_custo', index, e.target.value)} className="pl-8 text-right" disabled={!totalAmount || totalAmount <= 0} />
                                    </div>
                                    <Button type="button" variant="ghost" size="icon" onClick={() => removeCentro(index)}><X className="h-4 w-4 text-muted-foreground"/></Button>
                                </div>
                            ))}
                            <Button type="button" variant="outline" className="w-full" onClick={() => handleAddRateio()}><Plus className="mr-2 h-4 w-4"/> Adicionar Rateio</Button>
                            <div className="flex items-center gap-4 pt-2">
                            <Progress value={totalRateioPercent} />
                            <span className="text-sm font-medium text-muted-foreground">{Math.round(totalRateioPercent)}%</span>
                            </div>
                            {errors.rateioCentros && <p className="text-xs text-red-500">{errors.rateioCentros.message || errors.rateioCentros.root?.message}</p>}
                        </div>
                    )}


                    <div className="space-y-2">
                    <Label htmlFor="obs">Observações</Label>
                    <Textarea id="obs" {...register("obs")} placeholder="EX: REFERENTE AO CONTRATO X, N. FISCAL Y..."/>
                    </div>

                </div>
                </ScrollArea>
                <DialogFooter className="p-6 border-t">
                    <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
                    <Button type="submit" disabled={isProcessing}>
                        {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Salvar Transação
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
      
       <AlertDialog open={!!confirmationData} onOpenChange={(open) => { if (!open) setConfirmationData(null); }}>
        <AlertDialogContent className="bg-destructive/5 border-destructive/50">
            <AlertDialogHeader>
                <AlertDialogTitle className="text-destructive">Lançamento Duplicado?</AlertDialogTitle>
                <AlertDialogDescription>
                    Já existe(m) {confirmationData?.duplicates.length} lançamento(s) com o mesmo valor, data e contato. Deseja salvar mesmo assim?
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    disabled={isProcessing}
                    onClick={async () => {
                        if (confirmationData) {
                            await executeSave(confirmationData.data);
                        }
                    }}
                >
                    {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Salvar Mesmo Assim'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

      <CreateCategoriaDialog open={isCategoriaDialogOpen} onOpenChange={setIsCategoriaDialogOpen} />
      <CreateEditPersonDialog
        open={isPessoaDialogOpen}
        onOpenChange={setIsPessoaDialogOpen}
        defaultRole={{ isCliente: type === 'revenue', isFornecedor: type === 'expense' }}
      />
      <CreateFormaDialog open={isFormaDialogOpen} onOpenChange={setIsFormaDialogOpen} />
    </>
  );
}
