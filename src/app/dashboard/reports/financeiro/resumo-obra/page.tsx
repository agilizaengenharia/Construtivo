'use client';

import * as React from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Obra, Transacao, Pessoa } from '@/lib/types';
import { Loader2, TrendingUp, TrendingDown, DollarSign, Filter, ClipboardList } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SearchableSelect } from '@/components/ui/searchable-select';

interface FinancialSummary {
    totalRevenue: number;
    totalExpense: number;
    balance: number;
    revenueByClient: { name: string; total: number }[];
    expenseBySupplier: { name: string; total: number }[];
}

const SummaryTable = ({ title, data, type }: { title: string; data: { name: string; total: number }[]; type: 'revenue' | 'expense' }) => (
    <Card>
        <CardHeader>
            <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{type === 'revenue' ? 'Cliente' : 'Fornecedor'}</TableHead>
                        <TableHead className="text-right">Valor Total</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.length > 0 ? (
                        data.map(item => (
                            <TableRow key={item.name}>
                                <TableCell className="font-medium">{item.name}</TableCell>
                                <TableCell className={`text-right font-semibold ${type === 'revenue' ? 'text-green-600' : 'text-red-600'}`}>
                                    {item.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={2} className="text-center h-24">Nenhum dado encontrado.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
    </Card>
);

export default function ResumoObraPage() {
    const firestore = useFirestore();
    const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();

    const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
    const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

    const transactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
    const { data: allTransactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);
    
    const pessoasQuery = React.useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
    const { data: pessoasData, isLoading: isLoadingPessoas } = useCollection<Pessoa>(pessoasQuery);
    
    const isLoading = isLoadingObras || isLoadingTransactions || isLoadingPessoas;

    const obraOptions = React.useMemo(() => {
        if (!obrasData) return [];
        return obrasData.map(obra => ({ label: obra.name, value: obra.id }));
    }, [obrasData]);


    const selectedObra = React.useMemo(() => {
        if (!selectedObraId || !obrasData) return null;
        return obrasData.find(o => o.id === selectedObraId);
    }, [selectedObraId, obrasData]);

    const financialSummary: FinancialSummary | null = React.useMemo(() => {
        if (!selectedObraId || !allTransactions || !pessoasData) return null;

        const obraTransactions = allTransactions.filter(t => t.workId === selectedObraId || t.obraId === selectedObraId);
        const pessoasMap = new Map(pessoasData.map(p => [p.id, p.name]));
        
        let totalRevenue = 0;
        let totalExpense = 0;
        const revenueByClient: Record<string, number> = {};
        const expenseBySupplier: Record<string, number> = {};

        obraTransactions.forEach(t => {
            const amount = t.value ?? t.amount ?? 0;
            if (String(t.type).toLowerCase() === 'revenue') {
                totalRevenue += amount;
                const clientId = t.clientId ?? t.fornecedor_cliente;
                if (clientId) {
                    const clientName = pessoasMap.get(clientId) || t.clientName || 'Cliente Desconhecido';
                    revenueByClient[clientName] = (revenueByClient[clientName] || 0) + amount;
                }
            } else if (String(t.type).toLowerCase() === 'expense') {
                totalExpense += amount;
                const supplierId = t.supplierId ?? t.fornecedor_cliente;
                if (supplierId) {
                    const supplierName = pessoasMap.get(supplierId) || t.supplierName || 'Fornecedor Desconhecido';
                    expenseBySupplier[supplierName] = (expenseBySupplier[supplierName] || 0) + amount;
                }
            }
        });
        
        const formatGroupedData = (groupedData: Record<string, number>) => Object.entries(groupedData)
            .map(([name, total]) => ({ name, total }))
            .sort((a, b) => b.total - a.total);

        return {
            totalRevenue,
            totalExpense,
            balance: totalRevenue - totalExpense,
            revenueByClient: formatGroupedData(revenueByClient),
            expenseBySupplier: formatGroupedData(expenseBySupplier),
        };
    }, [selectedObraId, allTransactions, pessoasData]);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold font-headline">Resumo Financeiro da Obra</h1>
                <p className="text-muted-foreground">
                    Análise consolidada de receitas, despesas e saldo por projeto.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Filter className="h-5 w-5" /> Selecione a Obra
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="w-full md:w-1/2">
                        <SearchableSelect
                            id="obra-select"
                            options={obraOptions}
                            value={selectedObraId}
                            onChange={setSelectedObraId}
                            placeholder="Digite para buscar uma obra..."
                        />
                    </div>
                </CardContent>
            </Card>

            {isLoading && selectedObraId && (
                <div className="flex h-64 items-center justify-center">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
            )}

            {!selectedObraId && !isLoading && (
                 <Card className="flex flex-1 h-96 items-center justify-center rounded-lg border border-dashed shadow-sm">
                    <div className="flex flex-col items-center gap-2 text-center">
                        <ClipboardList className="h-12 w-12 text-muted-foreground"/>
                        <h3 className="text-2xl font-bold tracking-tight">Nenhuma obra selecionada</h3>
                        <p className="text-sm text-muted-foreground">Selecione uma obra acima para começar.</p>
                    </div>
                </Card>
            )}

            {selectedObra && financialSummary && !isLoading && (
                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Dados Gerais e Faturamento</CardTitle>
                            <CardDescription>{selectedObra.name}</CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-sm">
                            <div className="space-y-1"><p className="text-muted-foreground">Cliente</p><p className="font-medium">{selectedObra.cliente}</p></div>
                            <div className="space-y-1"><p className="text-muted-foreground">Orçamento</p><p className="font-medium">{(selectedObra.budget || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p></div>
                            <div className="space-y-1"><p className="text-muted-foreground">Condição de Pagamento</p><p className="font-medium">{selectedObra.condicaoPagamento}</p></div>
                            <div className="space-y-1 col-span-1 md:col-span-2 lg:col-span-3"><p className="text-muted-foreground">Detalhes de Faturamento</p><p className="font-medium whitespace-pre-wrap">{selectedObra.detalhesFaturamento}</p></div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Receita Total</CardTitle>
                                <TrendingUp className="h-5 w-5 text-green-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-green-600">{financialSummary.totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Despesa Total</CardTitle>
                                <TrendingDown className="h-5 w-5 text-red-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-red-500">{financialSummary.totalExpense.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Saldo</CardTitle>
                                <DollarSign className="h-5 w-5 text-blue-500" />
                            </CardHeader>
                            <CardContent>
                                <div className={`text-2xl font-bold ${financialSummary.balance >= 0 ? 'text-blue-600' : 'text-destructive'}`}>{financialSummary.balance.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                            </CardContent>
                        </Card>
                    </div>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SummaryTable title="Receitas por Cliente" data={financialSummary.revenueByClient} type="revenue" />
                        <SummaryTable title="Despesas por Fornecedor" data={financialSummary.expenseBySupplier} type="expense" />
                    </div>
                </div>
            )}
        </div>
    );
}
