'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFirestore, useCollection } from '@/firebase';
import { doc, collection, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';
import { Loader2, CheckCircle2, AlertCircle, Calculator } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Transacao, ContaBancaria, FormaDePagamento } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface SettlementDialogProps {
  transaction: Transacao;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettlementDialog({ transaction, open, onOpenChange }: SettlementDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Form states
  const [paymentDate, setPaymentDate] = React.useState(new Date().toISOString().split('T')[0]);
  const [paidValue, setPaidValue] = React.useState<number>(0);
  const [selectedAccountId, setSelectedAccountId] = React.useState<string>('');
  const [selectedFormaId, setSelectedFormaId] = React.useState<string>('');
  const [obs, setObs] = React.useState('');
  const [createResidue, setCreateResidue] = React.useState(true);

  const isRevenue = String(transaction.type).toLowerCase() === 'revenue';
  const totalValue = transaction.value ?? transaction.amount ?? 0;

  // Data fetching for selects
  const contasQuery = React.useMemo(() => collection(firestore, 'db_contas'), [firestore]);
  const { data: contas } = useCollection<ContaBancaria>(contasQuery);
  
  const formasQuery = React.useMemo(() => collection(firestore, 'db_formas'), [firestore]);
  const { data: formas } = useCollection<FormaDePagamento>(formasQuery);

  React.useEffect(() => {
    if (open) {
      setPaidValue(totalValue);
      setPaymentDate(new Date().toISOString().split('T')[0]);
      setSelectedAccountId(transaction.accountId ?? '');
      setSelectedFormaId(transaction.paymentMethodId ?? '');
      setObs('');
    }
  }, [open, totalValue, transaction]);

  const isPartial = paidValue < totalValue;
  const residueValue = totalValue - paidValue;

  const handleSubmit = async () => {
    if (paidValue <= 0) {
      toast({ variant: 'destructive', title: 'Valor inválido', description: 'O valor pago deve ser maior que zero.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const batch = writeBatch(firestore);
      const originalRef = doc(firestore, 'db_transactions', transaction.id);

      // 1. Atualizar transação original como PAGA
      const updateData: any = {
        status: 'PAID',
        paidValue: paidValue,
        paymentDate: paymentDate,
        updatedAt: serverTimestamp(),
      };

      if (selectedAccountId) updateData.accountId = selectedAccountId;
      if (selectedFormaId) updateData.paymentMethodId = selectedFormaId;
      if (obs) updateData.observation = `${transaction.observation || transaction.obs || ''}\n[LIQUIDAÇÃO]: ${obs}`.trim();

      batch.update(originalRef, updateData);

      // 2. Criar resíduo se for parcial e solicitado
      if (isPartial && createResidue && residueValue > 0) {
        const residueRef = doc(collection(firestore, 'db_transactions'));
        const residueData = {
          ...transaction,
          id: residueRef.id,
          status: 'PENDING',
          value: residueValue,
          amount: residueValue, // retrocompatibilidade
          paidValue: 0,
          paidAmount: 0, // retrocompatibilidade
          paymentDate: null,
          description: `${transaction.description} (Resíduo)`,
          createdAt: serverTimestamp(),
          parentTransactionId: transaction.id,
        };
        // @ts-ignore
        delete residueData.id;
        batch.set(residueRef, residueData);
      }

      await batch.commit();

      toast({
        title: isRevenue ? 'Recebimento confirmado!' : 'Pagamento confirmado!',
        description: isPartial && createResidue 
          ? `Baixa parcial realizada. Um novo lançamento de ${residueValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} foi criado.`
          : 'Baixa realizada com sucesso.',
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao processar', description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className={isRevenue ? "text-green-600" : "text-red-600"} />
            Confirmar {isRevenue ? 'Recebimento' : 'Pagamento'}
          </DialogTitle>
          <DialogDescription>
            Revise os valores e detalhes financeiros antes de confirmar a baixa no sistema.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="bg-muted/30 p-4 rounded-lg space-y-2 border">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Descrição:</span>
              <span className="font-medium">{transaction.description}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Valor Original:</span>
              <span className="font-bold">{totalValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="payDate">Data da Liquidação</Label>
              <Input 
                id="payDate" 
                type="date" 
                value={paymentDate} 
                onChange={(e) => setPaymentDate(e.target.value)} 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payValue">Valor {isRevenue ? 'Recebido' : 'Pago'} (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">R$</span>
                <Input 
                  id="payValue" 
                  type="number" 
                  step="0.01"
                  className="pl-8"
                  value={paidValue}
                  onChange={(e) => setPaidValue(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Conta Bancária</Label>
              <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a conta..." />
                </SelectTrigger>
                <SelectContent>
                  {contas?.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.bank})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Forma de Pgto.</Label>
              <Select value={selectedFormaId} onValueChange={setSelectedFormaId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a forma..." />
                </SelectTrigger>
                <SelectContent>
                  {formas?.map(f => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isPartial && (
            <Alert className="bg-amber-50 border-amber-200">
              <Calculator className="h-4 w-4 text-amber-600" />
              <AlertTitle className="text-amber-800 font-bold">Liquidação Parcial Detectada</AlertTitle>
              <AlertDescription className="text-amber-700">
                Faltam {residueValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} para o valor total.
                <div className="flex items-center space-x-2 mt-3">
                  <Checkbox 
                    id="residue" 
                    checked={createResidue} 
                    onCheckedChange={(checked) => setCreateResidue(!!checked)} 
                  />
                  <Label htmlFor="residue" className="text-xs font-bold uppercase cursor-pointer">Gerar novo lançamento pendente com o saldo restante</Label>
                </div>
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="settleObs">Detalhes da Liquidação (Observações)</Label>
            <Textarea 
              id="settleObs" 
              placeholder="Ex: Pago com desconto de pontualidade / Recebido via transferência direta..." 
              value={obs}
              onChange={(e) => setObs(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={isSubmitting} className={isRevenue ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            Confirmar Baixa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
