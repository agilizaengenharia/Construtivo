'use client';

import { useEffect, useMemo, useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useCollection, useFirestore } from '@/firebase';
import { collection, query, doc, where, writeBatch } from 'firebase/firestore';
import { Loader2, DollarSign, Search, Info } from 'lucide-react';
import type { Transacao } from '@/lib/types';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Checkbox } from '../ui/checkbox';
import { AddTransactionDialog } from './add-transaction-dialog';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { ScrollArea } from '../ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';

const batchPaymentSchema = z.object({
  paymentDate: z.string().min(1, {
    message: 'A data de pagamento é obrigatória.',
  }),
  conta: z.string().optional(),
  obs: z.string().optional(),
});

type BatchPaymentFormData = z.infer<typeof batchPaymentSchema>;

interface BatchPaymentDialogProps {
  onSuccess?: () => void;
  children: React.ReactNode;
}

export function BatchPaymentDialog({ onSuccess, children }: BatchPaymentDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isOpen, setIsOpen] = useState(false);
  
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const { control, handleSubmit, formState: { isSubmitting, errors }, reset, setValue, register } = useForm<BatchPaymentFormData>({
    resolver: zodResolver(batchPaymentSchema),
  });

  // Data fetching
  const pendingExpensesQuery = useMemo(() => {
    return query(
      collection(firestore, 'db_transactions'),
      where('type', '==', 'expense'),
      where('status', '==', 'pending')
    );
  }, [firestore]);
  const { data: allPendingExpenses, isLoading } = useCollection<Transacao>(pendingExpensesQuery);

  const filteredExpenses = useMemo(() => {
    if (!allPendingExpenses) return [];
    return allPendingExpenses.filter(t =>
      (t.description?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (t.fornecedor_cliente?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );
  }, [allPendingExpenses, searchTerm]);

  const selectedTransactions = useMemo(() => {
    if (!allPendingExpenses) return [];
    return allPendingExpenses.filter(t => selectedIds.includes(t.id));
  }, [allPendingExpenses, selectedIds]);

  const totalAmount = useMemo(() => {
    return selectedTransactions.reduce((sum, t) => sum + t.amount, 0);
  }, [selectedTransactions]);

  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedIds(prev =>
      checked ? [...prev, id] : prev.filter(rowId => rowId !== id)
    );
  };
  
  useEffect(() => {
    if (isOpen) {
      const today = new Date().toISOString().split('T')[0];
      reset({ paymentDate: today, conta: '', obs: '' });
      setSelectedIds([]);
      setSearchTerm('');
    }
  }, [isOpen, reset]);

  const onSubmit = async (data: BatchPaymentFormData) => {
    if (selectedIds.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Nenhuma despesa selecionada',
        description: 'Por favor, selecione ao menos uma despesa para pagar.',
      });
      return;
    }

    try {
      const chunks: Transacao[][] = [];
      for (let i = 0; i < selectedTransactions.length; i += 500) {
        chunks.push(selectedTransactions.slice(i, i + 500));
      }

      for (const chunk of chunks) {
        const batch = writeBatch(firestore);
        for (const transaction of chunk) {
            const docRef = doc(firestore, 'db_transactions', transaction.id);
            const updateData: Partial<Transacao> = {
                status: 'paid',
                paymentDate: data.paymentDate,
                paidAmount: transaction.amount,
                ...(data.conta && { conta: data.conta }),
                ...(data.obs && { obs: `${transaction.obs || ''} ${data.obs}`.trim() }),
            };
            batch.update(docRef, updateData);
        }
        await batch.commit();
      }

      toast({
        title: 'Sucesso!',
        description: `${selectedTransactions.length} despesa(s) foram marcadas como pagas.`,
      });
      setIsOpen(false);
      onSuccess?.();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao processar pagamento em lote',
        description: error.message,
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline text-2xl">Novo Pagamento em Lote</DialogTitle>
          <DialogDescription>
            Selecione múltiplas despesas, adicione novos lançamentos e realize um pagamento único.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-8">
                    {/* Section 1 */}
                    <div className="space-y-4">
                        <h2 className="text-lg font-semibold">1. Selecione as Despesas</h2>
                        <div className="flex items-center gap-2">
                            <AddTransactionDialog type="expense" trigger={<Button type="button" variant="outline">+ Lançar Nova Despesa</Button>} />
                            <div className="relative w-full">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Filtrar por descrição, fornecedor..."
                                    className="pl-9"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>

                        <ScrollArea className="h-64 rounded-md border">
                            <div className="p-4 space-y-4">
                                {isLoading && <div className="flex justify-center items-center h-full"><Loader2 className="animate-spin" /></div>}
                                {!isLoading && filteredExpenses?.length === 0 && <p className="text-sm text-muted-foreground text-center">Nenhuma despesa pendente encontrada.</p>}
                                {filteredExpenses?.map((t) => (
                                    <div key={t.id} className="flex items-center gap-4 p-2 rounded-md hover:bg-muted">
                                        <Checkbox id={`check-${t.id}`} onCheckedChange={(checked) => handleSelectRow(t.id, !!checked)} />
                                        <Label htmlFor={`check-${t.id}`} className="flex-1 cursor-pointer">
                                            <p className="font-medium">{t.description}</p>
                                            <p className="text-xs text-muted-foreground">{t.fornecedor_cliente}</p>
                                        </Label>
                                        <div className="text-right">
                                            <p className="font-semibold">{t.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                                            <p className="text-xs text-muted-foreground">{t.dueDate ? new Date(t.dueDate.replace(/-/g, '/')).toLocaleDateString('pt-BR') : ''}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>

                    {/* Section 2 */}
                    <div className="space-y-4">
                        <h2 className="text-lg font-semibold">2. Detalhes do Pagamento</h2>
                        <Alert>
                            <Info className="h-4 w-4" />
                            <AlertTitle>Resumo do Pagamento</AlertTitle>
                            <AlertDescription className="flex justify-between items-center">
                                <span>{selectedIds.length} despesa(s) selecionada(s)</span>
                                <span className="font-semibold">Total a pagar: {totalAmount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                            </AlertDescription>
                        </Alert>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="paymentDate">Data do Pagamento</Label>
                                <Input id="paymentDate" type="date" {...register("paymentDate")} />
                                {errors.paymentDate && <p className="text-xs text-red-500 mt-1">{errors.paymentDate.message}</p>}
                            </div>
                            <div className="space-y-2">
                                <Label>Valor Total do Pagamento</Label>
                                <Input disabled value={totalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="conta">Conta de Saída</Label>
                            <Select onValueChange={(value) => setValue('conta', value)}>
                                <SelectTrigger id="conta">
                                    <SelectValue placeholder="Selecione a conta..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {/* TODO: Fetch accounts from a collection */}
                                    <SelectItem value="cora">Cora</SelectItem>
                                    <SelectItem value="sicredi">Sicredi</SelectItem>
                                    <SelectItem value="caixa">Caixa</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="obs">Observação Geral (Opcional)</Label>
                            <Textarea id="obs" placeholder="Ex: Pagamento referente à NF-12345" {...register('obs')} />
                        </div>
                    </div>
                </div>
            </ScrollArea>
            <DialogFooter className="p-6 border-t">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={isSubmitting || selectedIds.length === 0}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirmar Pagamento
                </Button>
            </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
