
'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCollection, useFirestore } from '@/firebase';
import { collection, writeBatch, doc, serverTimestamp, Timestamp } from 'firebase/firestore';
import type { Obra, Categoria, Transacao } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  HandCoins,
  Save,
  Loader2,
  Trash2,
  Calculator,
  Zap,
  Plus,
} from 'lucide-react';
import { format, addMonths, subMonths, endOfMonth, startOfMonth, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { parseDateString, cn } from '@/lib/utils';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { CreateCategoriaDialog } from '@/components/cadastros/categorias/create-categoria-dialog';

interface RateioItem {
  id: string;
  name: string;
  faturamento: number;
  percent: number; 
}

export default function GestaoImpostosPage() {
  const { toast } = useToast();
  const firestore = useFirestore();

  // Estados de Controle
  const [currentDate, setCurrentDate] = React.useState<Date | null>(null);
  const [activeTab, setActiveTab] = React.useState('apuracao');
  const [isSavingDas, setIsSavingDas] = React.useState(false);
  const [isSavingInss, setIsSavingInss] = React.useState(false);
  const [resetKey, setResetKey] = React.useState(0);
  const [isCategoriaDialogOpen, setIsCategoriaDialogOpen] = React.useState(false);

  // Valores de Apuração
  const [valorDas, setValorDas] = React.useState('0');
  const [valorInss, setValorInss] = React.useState('0');
  const [aliquotaDas, setAliquotaDas] = React.useState('');
  const [aliquotaInss, setAliquotaInss] = React.useState('');
  
  // Matriz de Rateio
  const [rateioObras, setRateioObras] = React.useState<RateioItem[]>([]);
  const [selectedCategoriaId, setSelectedCategoriaId] = React.useState<string | undefined>();

  React.useEffect(() => {
    setCurrentDate(new Date());
  }, []);

  // Busca de dados
  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

  const categoriasQuery = React.useMemo(() => collection(firestore, 'db_categorias'), [firestore]);
  const { data: categoriasData } = useCollection<Categoria>(categoriasQuery);

  const allTransactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: allTransactions } = useCollection<Transacao>(allTransactionsQuery);

  // Filtra receitas (A Receber + Recebido) do mês em memória
  const monthRevenues = React.useMemo(() => {
    if (!allTransactions || !currentDate) return [];
    const start = startOfMonth(currentDate);
    const end = endOfMonth(currentDate);

    return allTransactions.filter(t => {
        const type = String(t.type || '').toLowerCase();
        if (type !== 'revenue' && type !== 'receita') return false;

        const tDate = parseDateString(t.date || t.dueDate || t.paymentDate);
        if (!tDate) return false;

        const d = new Date(tDate);
        d.setHours(0,0,0,0);
        return d >= start && d <= end;
    });
  }, [allTransactions, currentDate]);

  const totalFaturadoMes = React.useMemo(() => {
    return monthRevenues.reduce((sum, t) => sum + (t.value ?? t.amount ?? 0), 0);
  }, [monthRevenues]);

  const despesaCategorias = React.useMemo(() => 
    categoriasData?.filter(c => c.type === 'despesa').sort((a, b) => a.name.localeCompare(b.name)) || [],
    [categoriasData]
  );

  const obraOptions = React.useMemo(() => 
    obrasData?.map(o => ({ value: o.id, label: o.name })) || [], 
  [obrasData]);

  const totalDas = parseFloat(valorDas.replace(',', '.')) || 0;
  const totalInss = parseFloat(valorInss.replace(',', '.')) || 0;

  const handleCalcTotalByAliquota = (type: 'DAS' | 'INSS') => {
      const aliq = parseFloat((type === 'DAS' ? aliquotaDas : aliquotaInss).replace(',', '.')) || 0;
      const calc = totalFaturadoMes * (aliq / 100);
      if (type === 'DAS') setValorDas(calc.toFixed(2));
      else setValorInss(calc.toFixed(2));
      toast({ title: "Valor Sugerido", description: `${type} calculado em ${aliq}% sobre o faturamento total.` });
  };

  const recalculatePercents = (currentRateio: RateioItem[]) => {
    const totalFaturadoLista = currentRateio.reduce((sum, item) => sum + item.faturamento, 0);

    if (totalFaturadoLista <= 0) {
        if (currentRateio.length === 0) return [];
        const share = 100 / currentRateio.length;
        return currentRateio.map(item => ({ ...item, percent: share }));
    }

    return currentRateio.map(item => ({
        ...item,
        percent: (item.faturamento / totalFaturadoLista) * 100
    }));
  };

  const handleAddObra = (obraId: string) => {
    if (!obraId || obraId === "") return;
    
    if (rateioObras.find(o => o.id === obraId)) {
        setResetKey(k => k + 1);
        toast({ variant: "destructive", title: "Obra já está no rateio" });
        return;
    }
    
    const obra = obrasData?.find(o => o.id === obraId);
    if (obra) {
        // Busca faturamento abrangente: A Receber + Recebido
        const faturamentoObra = monthRevenues
            .filter(t => {
                const tWorkId = t.workId || t.obraId;
                const isIdMatch = tWorkId === obraId;
                const obraNameLower = obra.name.toLowerCase();
                const isNameMatch = 
                    t.workName?.toLowerCase() === obraNameLower || 
                    t.description?.toLowerCase().includes(obraNameLower) ||
                    t.clientName?.toLowerCase() === obraNameLower;
                return isIdMatch || isNameMatch;
            })
            .reduce((sum, t) => sum + (t.value ?? t.amount ?? 0), 0);

        // Se não houver faturamento detectado, sugere o budget como base
        const valorBase = faturamentoObra > 0 ? faturamentoObra : (obra.budget || 0);

        const newItem: RateioItem = {
            id: obra.id,
            name: obra.name,
            faturamento: valorBase,
            percent: 0,
        };

        const newList = [...rateioObras, newItem];
        setRateioObras(recalculatePercents(newList));
        
        // Limpeza forçada do seletor
        setResetKey(k => k + 1);
        
        toast({ 
          title: "Obra Adicionada", 
          description: faturamentoObra > 0 
            ? `Faturamento mensal (A Receber + Recebido) carregado: R$ ${faturamentoObra.toLocaleString('pt-BR')}`
            : `Usando orçamento da obra como base (sem faturamento no mês).`
        });
    }
  };

  const handleRemoveObra = (id: string) => {
    const newList = rateioObras.filter(o => o.id !== id);
    setRateioObras(recalculatePercents(newList));
  };

  const handleUpdateFaturamento = (id: string, value: string) => {
    const numeric = parseFloat(value.replace(/[^0-9.-]+/g,"").replace(',', '.')) || 0;
    const newList = rateioObras.map(item => item.id === id ? { ...item, faturamento: numeric } : item);
    setRateioObras(recalculatePercents(newList));
  };

  const handleUpdateParticipacaoManual = (id: string, value: string) => {
    const numeric = parseFloat(value.replace(',', '.')) || 0;
    setRateioObras(prev => prev.map(item => item.id === id ? { ...item, percent: numeric } : item));
  };

  const totalParticipacao = rateioObras.reduce((sum, o) => sum + o.percent, 0);

  const handleLaunchFinanceiro = async (type: 'DAS' | 'INSS') => {
    if (!currentDate || !selectedCategoriaId) {
        toast({ variant: "destructive", title: "Erro", description: "Selecione uma categoria financeira para o lançamento." });
        return;
    }
    
    const valorTotal = type === 'DAS' ? totalDas : totalInss;
    if (valorTotal <= 0) {
        toast({ variant: "destructive", title: "Valor Inválido", description: `Defina o valor total do ${type} primeiro.` });
        return;
    }

    if (Math.abs(totalParticipacao - 100) > 0.1) {
        toast({ variant: "destructive", title: "Rateio Incompleto", description: "A soma total deve ser 100%." });
        return;
    }

    if (type === 'DAS') setIsSavingDas(true);
    else setIsSavingInss(true);

    try {
        const batch = writeBatch(firestore);
        const dueDate = endOfMonth(addMonths(currentDate, 1)); 
        const periodoStr = format(currentDate, "MM/yyyy");

        rateioObras.forEach(obra => {
            const amountObra = valorTotal * (obra.percent / 100);
            if (amountObra > 0.01) {
                const newRef = doc(collection(firestore, 'db_transactions'));
                batch.set(newRef, {
                    type: 'EXPENSE',
                    status: 'PENDING',
                    description: `Imposto ${type} - Período ${periodoStr} - Obra: ${obra.name}`,
                    workId: obra.id,
                    value: amountObra,
                    amount: amountObra,
                    categoryId: selectedCategoriaId,
                    date: Timestamp.fromDate(dueDate),
                    observation: `Rateio de ${obra.percent.toFixed(2)}% (Base Faturamento R$ ${obra.faturamento.toLocaleString('pt-BR')})`,
                    createdAt: serverTimestamp()
                });
            }
        });
        
        await batch.commit();
        toast({ title: "Sucesso!", description: `Guias de ${type} geradas no financeiro.` });
    } catch (error: any) {
        toast({ variant: "destructive", title: "Erro no lançamento", description: error.message });
    } finally {
        setIsSavingDas(false);
        setIsSavingInss(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline">Gestão de Impostos</h1>
          <p className="text-muted-foreground">Distribuição tributária proporcional por faturamento mensal (Contas a Receber + Recebido).</p>
        </div>
        <div className="flex items-center gap-2 mt-4 sm:mt-0 bg-white p-2 rounded-xl shadow-sm border">
            <Button variant="ghost" size="icon" onClick={() => currentDate && setCurrentDate(subMonths(currentDate, 1))}>
                <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="w-40 text-center font-bold uppercase tracking-tight text-primary">
                {currentDate && isValid(currentDate) ? format(currentDate, "MMMM 'de' yyyy", { locale: ptBR }) : '...'}
            </span>
            <Button variant="ghost" size="icon" onClick={() => currentDate && setCurrentDate(addMonths(currentDate, 1))}>
                <ChevronRight className="h-4 w-4" />
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-blue-50 border-blue-200 shadow-sm">
            <CardHeader className="pb-1"><CardTitle className="text-[10px] font-black uppercase tracking-widest text-blue-600">Total DAS (Apuração)</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-black text-blue-700">{totalDas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div></CardContent>
        </Card>
        <Card className="bg-amber-50 border-amber-200 shadow-sm">
            <CardHeader className="pb-1"><CardTitle className="text-[10px] font-black uppercase tracking-widest text-amber-600">Total INSS (Apuração)</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-black text-amber-700">{totalInss.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div></CardContent>
        </Card>
        <Card className="bg-slate-50 border-slate-200 shadow-sm">
            <CardHeader className="pb-1"><CardTitle className="text-[10px] font-black uppercase tracking-widest text-slate-600">Faturamento Bruto (A Rec + Rec)</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-black text-slate-700">{totalFaturadoMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div></CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="apuracao">1. Apuração de Valores</TabsTrigger>
          <TabsTrigger value="rateio">2. Matriz de Rateio por Obra</TabsTrigger>
        </TabsList>
        
        <TabsContent value="apuracao" className="space-y-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-blue-600" /> Simples Nacional (DAS)</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase">Alíquota do Imposto (%)</Label>
                                <div className="flex gap-2">
                                    <Input value={aliquotaDas} onChange={e => setAliquotaDas(e.target.value)} placeholder="0,00" />
                                    <Button variant="outline" size="icon" onClick={() => handleCalcTotalByAliquota('DAS')} title="Calcular Valor Total"><Zap className="h-4 w-4 text-blue-500" /></Button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase">Valor da Guia (R$)</Label>
                                <Input value={valorDas} onChange={e => setValorDas(e.target.value)} className="font-bold text-blue-700" placeholder="0,00" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle className="flex items-center gap-2"><HandCoins className="h-5 w-5 text-amber-600" /> INSS / Previdência</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase">Alíquota do Imposto (%)</Label>
                                <div className="flex gap-2">
                                    <Input value={aliquotaInss} onChange={e => setAliquotaInss(e.target.value)} placeholder="0,00" />
                                    <Button variant="outline" size="icon" onClick={() => handleCalcTotalByAliquota('INSS')} title="Calcular Valor Total"><Zap className="h-4 w-4 text-amber-500" /></Button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase">Valor do INSS (R$)</Label>
                                <Input value={valorInss} onChange={e => setValorInss(e.target.value)} className="font-bold text-amber-700" placeholder="0,00" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
            <div className="flex justify-end">
                <Button onClick={() => setActiveTab('rateio')} className="gap-2 px-8 py-6 font-bold uppercase tracking-widest">
                    Próximo Passo: Matriz de Rateio <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </TabsContent>

        <TabsContent value="rateio" className="space-y-6 pt-4">
            <Card>
                <CardHeader className="pb-4">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="space-y-2 w-full md:max-w-md">
                            <Label className="text-xs font-black uppercase text-primary tracking-widest">Adicionar Obra ao Rateio</Label>
                            <SearchableSelect 
                                key={resetKey}
                                id="tax-obra-add"
                                options={obraOptions}
                                value=""
                                onChange={handleAddObra}
                                placeholder="Busque a obra para carregar faturamento..."
                                disabled={isLoadingObras}
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border overflow-hidden">
                        <Table>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead className="w-10"></TableHead>
                                    <TableHead>Obra / Projeto</TableHead>
                                    <TableHead className="w-[180px]">Faturamento (A Rec+Rec)</TableHead>
                                    <TableHead className="w-[120px] text-center font-black">% Participação</TableHead>
                                    <TableHead className="text-right">Proporção DAS</TableHead>
                                    <TableHead className="text-right">Proporção INSS</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rateioObras.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRemoveObra(item.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                        <TableCell className="font-bold uppercase text-xs">{item.name}</TableCell>
                                        <TableCell>
                                            <Input 
                                                className="h-8 text-right font-mono text-xs bg-slate-50/50" 
                                                value={item.faturamento} 
                                                onChange={e => handleUpdateFaturamento(item.id, e.target.value)} 
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input 
                                                className="h-8 text-center font-black text-xs border-primary/20" 
                                                value={item.percent.toFixed(2)} 
                                                onChange={e => handleUpdateParticipacaoManual(item.id, e.target.value)} 
                                            />
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-xs text-blue-600">
                                            {(totalDas * (item.percent / 100)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-xs text-amber-600">
                                            {(totalInss * (item.percent / 100)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {rateioObras.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center h-48 text-muted-foreground italic text-sm">
                                            A matriz está vazia. Adicione obras acima para carregar o faturamento mensal e calcular o rateio.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="flex flex-col md:flex-row justify-between items-center p-6 bg-muted/30 rounded-xl gap-8 mt-8 border">
                        <div className="flex items-center gap-4 flex-1 w-full md:max-w-md">
                            <span className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                                <Calculator className="h-4 w-4" /> Soma Total:
                            </span>
                            <Progress value={totalParticipacao} className={cn("h-3 flex-1", Math.abs(totalParticipacao - 100) > 0.1 ? "[&>div]:bg-red-500" : "[&>div]:bg-green-600")} />
                            <span className={cn("font-black min-w-[80px] text-right text-sm", Math.abs(totalParticipacao - 100) > 0.1 ? "text-red-600" : "text-green-600")}>
                                {totalParticipacao.toFixed(1)}%
                            </span>
                        </div>
                        <div className="w-full md:w-80 space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Categoria Financeira p/ Lançamento</Label>
                            <div className="flex items-center gap-2">
                                <Select onValueChange={setSelectedCategoriaId} value={selectedCategoriaId}>
                                    <SelectTrigger className="h-10 flex-1">
                                        <SelectValue placeholder="Selecione a categoria..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {despesaCategorias.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" onClick={() => setIsCategoriaDialogOpen(true)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="flex gap-4 border-t pt-8 bg-slate-50/30">
                    <Button 
                        size="lg" 
                        onClick={() => handleLaunchFinanceiro('DAS')} 
                        disabled={isSavingDas || totalDas <= 0 || Math.abs(totalParticipacao - 100) > 0.5} 
                        className="flex-1 h-14 bg-blue-600 hover:bg-blue-700 text-white gap-3 font-black uppercase text-xs tracking-widest shadow-lg shadow-blue-200"
                    >
                        {isSavingDas ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Lançar DAS no Financeiro
                    </Button>
                    <Button 
                        size="lg" 
                        onClick={() => handleLaunchFinanceiro('INSS')} 
                        disabled={isSavingInss || totalInss <= 0 || Math.abs(totalParticipacao - 100) > 0.5} 
                        className="flex-1 h-14 bg-amber-600 hover:bg-amber-700 text-white gap-3 font-black uppercase text-xs tracking-widest shadow-lg shadow-amber-200"
                    >
                        {isSavingInss ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Lançar INSS no Financeiro
                    </Button>
                </CardFooter>
            </Card>
        </TabsContent>
      </Tabs>
      <CreateCategoriaDialog open={isCategoriaDialogOpen} onOpenChange={setIsCategoriaDialogOpen} />
    </div>
  );
}
