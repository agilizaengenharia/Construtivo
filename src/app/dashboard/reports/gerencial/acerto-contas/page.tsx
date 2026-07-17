'use client';

import * as React from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import { format, startOfMonth, endOfMonth, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Loader2, 
  Filter, 
  Printer, 
  User, 
  TrendingUp, 
  TrendingDown, 
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  FolderKanban,
  Building2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { Transacao, Pessoa, Obra, Empresa } from '@/lib/types';
import { parseDateString, cn } from '@/lib/utils';

export default function AcertoDeContasPage() {
  const firestore = useFirestore();
  const [selectedPessoaId, setSelectedPessoaId] = React.useState<string | undefined>();
  const [selectedObraId, setSelectedObraId] = React.useState<string>('all');
  const [startDate, setStartDate] = React.useState<string>(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = React.useState<string>(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [isPreviewMode, setIsPreviewMode] = React.useState(false);

  // Data fetching
  const pessoasQuery = React.useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData, isLoading: isLoadingPessoas } = useCollection<Pessoa>(pessoasQuery);

  const transactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: allTransactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);

  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);
  
  const empresaQuery = React.useMemo(() => collection(firestore, 'db_empresa'), [firestore]);
  const { data: empresaData, isLoading: isLoadingEmpresa } = useCollection<Empresa>(empresaQuery);
  const empresa = empresaData?.[0];

  const filterablePessoas = React.useMemo(() => {
    if (!pessoasData) return [];
    return pessoasData
      .filter(p => p.isFuncionario || p.isFornecedor)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(p => ({ value: p.id, label: `${p.name} (${p.isFuncionario ? 'Func.' : 'Fornec.'})` }));
  }, [pessoasData]);

  const obraOptions = React.useMemo(() => {
    const options = obrasData?.map(o => ({ value: o.id, label: o.name })) || [];
    return [{ value: 'all', label: 'Todas as Obras' }, ...options];
  }, [obrasData]);

  const selectedPessoa = React.useMemo(() => 
    pessoasData?.find(p => p.id === selectedPessoaId), 
  [selectedPessoaId, pessoasData]);

  const selectedObraName = React.useMemo(() => {
    if (selectedObraId === 'all') return 'Todas as Obras';
    return obrasData?.find(o => o.id === selectedObraId)?.name || 'Obra não encontrada';
  }, [selectedObraId, obrasData]);

  const obrasMap = React.useMemo(() => new Map(obrasData?.map(o => [o.id, o.name])), [obrasData]);

  const filteredTransactions = React.useMemo(() => {
    if (!allTransactions || !selectedPessoaId) return [];
    
    const start = parseDateString(startDate);
    const end = parseDateString(endDate);
    
    if (start && isValid(start)) start.setHours(0, 0, 0, 0);
    if (end && isValid(end)) end.setHours(23, 59, 59, 999);

    return allTransactions.filter(t => {
      // 1. Filtro de Pessoa
      const type = String(t.type || '').toLowerCase();
      const contactId = type === 'revenue' 
        ? t.clientId ?? t.fornecedor_cliente 
        : t.supplierId ?? t.fornecedor_cliente;
      
      if (contactId !== selectedPessoaId) return false;

      // 2. Filtro de Obra
      if (selectedObraId !== 'all') {
        const tObraId = t.workId || t.obraId;
        if (tObraId !== selectedObraId) return false;
      }

      // 3. Filtro de Data
      const tDate = parseDateString(t.date || t.dueDate);
      if (!tDate || !isValid(tDate)) return false;
      
      if (start && isValid(start) && tDate < start) return false;
      if (end && isValid(end) && tDate > end) return false;

      return true;
    }).sort((a, b) => {
        const dateA = parseDateString(a.date || a.dueDate)?.getTime() || 0;
        const dateB = parseDateString(b.date || b.dueDate)?.getTime() || 0;
        return dateB - dateA;
    });
  }, [allTransactions, selectedPessoaId, selectedObraId, startDate, endDate]);

  const stats = React.useMemo(() => {
    let totalPago = 0;
    let totalPendente = 0;
    filteredTransactions.forEach(t => {
      const status = String(t.status || '').toLowerCase();
      const amount = t.value ?? t.amount ?? 0;
      if (status === 'paid') {
        totalPago += (t.paidValue ?? t.paidAmount ?? amount);
      } else {
        totalPendente += amount;
      }
    });
    return { totalPago, totalPendente, totalGeral: totalPago + totalPendente };
  }, [filteredTransactions]);

  const handlePrint = () => {
    setIsPreviewMode(true);
    setTimeout(() => {
      window.print();
      setIsPreviewMode(false);
    }, 500);
  };

  const isLoading = isLoadingPessoas || isLoadingTransactions || isLoadingObras || isLoadingEmpresa;

  const safeFormat = (dateStr: string, fallback: string) => {
    const d = parseDateString(dateStr);
    return d && isValid(d) ? format(d, 'dd/MM/yy') : fallback;
  };

  if (isLoading) {
    return <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-bold font-headline">Acerto de Contas</h1>
          <p className="text-muted-foreground">Extrato financeiro por colaborador ou prestador de serviço.</p>
        </div>
        <Button onClick={handlePrint} disabled={!selectedPessoaId} variant="outline" className="gap-2">
          <Printer className="h-4 w-4" /> Imprimir Relatório
        </Button>
      </div>

      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-bold uppercase tracking-tight">
            <Filter className="h-4 w-4 text-primary" /> Configurar Filtros do Acerto
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
            <div className="md:col-span-4 space-y-2">
              <Label htmlFor="pessoa-acerto-filter" className="text-xs font-bold uppercase">Beneficiário</Label>
              <SearchableSelect
                id="pessoa-acerto-filter"
                options={filterablePessoas}
                value={selectedPessoaId}
                onChange={setSelectedPessoaId}
                placeholder="Selecione o funcionário ou terceiro..."
              />
            </div>
            <div className="md:col-span-3 space-y-2">
              <Label htmlFor="obra-acerto-filter" className="text-xs font-bold uppercase">Obra / Projeto</Label>
              <SearchableSelect
                id="obra-acerto-filter"
                options={obraOptions}
                value={selectedObraId}
                onChange={setSelectedObraId}
                placeholder="Filtrar por obra..."
              />
            </div>
            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="start-date" className="text-xs font-bold uppercase">De</Label>
              <Input 
                id="start-date" 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)} 
              />
            </div>
            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="end-date" className="text-xs font-bold uppercase">Até</Label>
              <Input 
                id="end-date" 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)} 
              />
            </div>
            <div className="md:col-span-1">
                <Button variant="ghost" className="w-full text-xs font-bold uppercase" onClick={() => {
                    setSelectedObraId('all');
                    setStartDate(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
                    setEndDate(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
                }}>Limpar</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {!selectedPessoaId ? (
        <Card className="flex flex-1 h-96 items-center justify-center rounded-lg border border-dashed shadow-sm print:hidden">
          <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
            <User className="h-12 w-12 opacity-20" />
            <p className="font-medium">Selecione um beneficiário acima para visualizar o extrato.</p>
          </div>
        </Card>
      ) : (
        <div id="printable-report" className="space-y-6">
          {/* Header para Impressão */}
          <div className="hidden print:block border-b-2 border-primary pb-6 mb-8">
            <div className="flex justify-between items-end">
              <div className="flex items-center gap-4">
                <div className="bg-primary text-white p-2 rounded-lg w-16 h-16 flex items-center justify-center overflow-hidden">
                    {empresa?.logoUrl ? (
                        <img src={empresa.logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                    ) : (
                        <Building2 className="h-10 w-10" />
                    )}
                </div>
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-primary uppercase">{empresa?.nomeFantasia || 'CONSTRUCONTROL'}</h1>
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Relatório de Acerto de Contas</p>
                </div>
              </div>
              <div className="text-right space-y-1">
                <p className="text-sm font-bold">{format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
                <div className="flex flex-col gap-0.5 text-[9px] font-black uppercase text-muted-foreground">
                    <p>Período: {safeFormat(startDate, 'Início')} à {safeFormat(endDate, 'Hoje')}</p>
                    <p>Projeto: {selectedObraName}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-primary/5 border-primary/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <User className="h-3 w-3" /> Beneficiário
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold">{selectedPessoa?.name}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {selectedPessoa?.cpfCnpj || 'Documento não informado'}
                </p>
                {selectedPessoa?.role && <p className="text-xs font-bold mt-1 uppercase text-primary">{selectedPessoa.role}</p>}
              </CardContent>
            </Card>

            <Card className="bg-green-50 border-green-100 dark:bg-green-950 dark:border-green-900">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-green-600 flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3" /> Total Pago
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-black text-green-700 dark:text-green-400">
                  {stats.totalPago.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <p className="text-xs text-green-600/80 font-medium mt-1 italic">No período selecionado</p>
              </CardContent>
            </Card>

            <Card className="bg-amber-50 border-amber-100 dark:bg-amber-950 dark:border-amber-900">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-2">
                  <Clock className="h-3 w-3" /> Saldo a Pagar
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-black text-amber-700 dark:text-amber-400">
                  {stats.totalPendente.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <p className="text-xs text-amber-600/80 font-medium mt-1 italic">Pendências do período</p>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-none border">
            <CardHeader className="print:pb-2">
              <div className="flex items-center justify-between">
                <div>
                    <CardTitle className="text-lg">Extrato Detalhado</CardTitle>
                    <CardDescription className="print:hidden">Listagem de lançamentos conforme os filtros aplicados.</CardDescription>
                </div>
                {selectedObraId !== 'all' && (
                    <Badge variant="secondary" className="gap-2 px-3 py-1">
                        <FolderKanban className="h-3 w-3" />
                        {selectedObraName}
                    </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-[100px]">Data</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Obra / Projeto</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTransactions.length > 0 ? (
                      filteredTransactions.map((t) => {
                        const dateObj = parseDateString(t.date || t.dueDate);
                        return (
                          <TableRow key={t.id}>
                            <TableCell className="font-medium text-xs">
                              {dateObj && isValid(dateObj) ? format(dateObj, 'dd/MM/yy') : 'N/A'}
                            </TableCell>
                            <TableCell>
                              <div className="font-bold text-xs uppercase">{t.description}</div>
                              {(t.observation || t.obs) && <div className="text-[10px] text-muted-foreground italic truncate max-w-[250px]">{t.observation || t.obs}</div>}
                            </TableCell>
                            <TableCell className="text-[10px] uppercase font-medium">
                              {obrasMap.get(t.workId || t.obraId || '') || 'Geral/Administrativo'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={String(t.status || '').toLowerCase() === 'paid' ? 'secondary' : 'outline'} className="text-[9px] uppercase font-black px-2 py-0 h-5">
                                {String(t.status || '').toLowerCase() === 'paid' ? 'Pago' : 'Pendente'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-sm">
                              {(t.value || t.amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Nenhum lançamento encontrado para este filtro.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableRow className="bg-muted/20 font-bold border-t-2">
                    <TableCell colSpan={4} className="text-right uppercase text-xs tracking-widest py-4">Total Filtrado no Período:</TableCell>
                    <TableCell className="text-right font-mono text-lg py-4">{stats.totalGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</TableCell>
                  </TableRow>
                </Table>
              </div>

              {/* Área de Assinatura para Impressão */}
              <div className="hidden print:grid grid-cols-2 gap-12 mt-20 pt-12 border-t border-dashed">
                <div className="text-center space-y-2">
                  <div className="border-t border-slate-400 mx-auto w-64 pt-2"></div>
                  <p className="text-[10px] font-black uppercase tracking-widest">Responsável {empresa?.nomeFantasia || 'Agiliza'}</p>
                </div>
                <div className="text-center space-y-2">
                  <div className="border-t border-slate-400 mx-auto w-64 pt-2"></div>
                  <p className="text-[10px] font-black uppercase tracking-widest">Assinatura do Recebedor</p>
                  <p className="text-[9px] font-bold text-muted-foreground uppercase">{selectedPessoa?.name}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4; margin: 1.5cm; }
          body { background: white !important; }
          [data-sidebar], header, .print\\:hidden, button, .hidden-print { display: none !important; }
          main { margin: 0 !important; padding: 0 !important; }
          .rounded-lg { border-radius: 0 !important; }
          .shadow-sm, .shadow-md, .shadow-lg, .shadow-2xl { box-shadow: none !important; }
          #printable-report { display: block !important; width: 100% !important; }
          table { width: 100% !important; border-collapse: collapse !important; }
          th, td { border: 1px solid #e2e8f0 !important; padding: 8px !important; }
          .bg-primary\\/5 { background-color: #f8fafc !important; }
          .text-primary { color: #0f172a !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}} />
    </div>
  );
}
