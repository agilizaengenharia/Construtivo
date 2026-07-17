'use client';

import * as React from 'react';
import { useMemo, useState } from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Obra, Transacao } from '@/lib/types';
import { Loader2, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import { parseDateString } from '@/lib/utils';
import { SearchableSelect } from '@/components/ui/searchable-select';


export default function FluxoDeCaixaPage() {
  const firestore = useFirestore();
  const [selectedObraId, setSelectedObraId] = useState<string | undefined>();

  // Data Fetching
  const obrasQuery = useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: areObrasLoading } = useCollection<Obra>(obrasQuery);

  const transactionsQuery = useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: allTransactions, isLoading: areTransactionsLoading } = useCollection<Transacao>(transactionsQuery);

  const obraOptions = useMemo(() => obrasData?.map(o => ({ value: o.id, label: o.name })) || [], [obrasData]);

  // Data Processing
  const filteredTransactions = useMemo(() => {
    if (!allTransactions) return [];
    if (!selectedObraId) return allTransactions;
    return allTransactions.filter(t => t.obraId === selectedObraId || t.workId === selectedObraId);
  }, [allTransactions, selectedObraId]);

  const { totalReceitas, totalDespesas, saldoRealizado } = useMemo(() => {
    let receitas = 0;
    let despesas = 0;
    filteredTransactions.forEach(t => {
      const status = String(t.status || '').toLowerCase();
      if (status === 'paid') {
        const amount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
        if (String(t.type).toLowerCase() === 'revenue') {
          receitas += amount;
        } else if (String(t.type).toLowerCase() === 'expense') {
          despesas += amount;
        }
      }
    });
    return {
      totalReceitas: receitas,
      totalDespesas: despesas,
      saldoRealizado: receitas - despesas,
    };
  }, [filteredTransactions]);
  
  const cashFlowData = useMemo(() => {
    const monthlyData: { [key: string]: { month: string; Receitas: number; Despesas: number } } = {};
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);

    for (let i = 0; i < 12; i++) {
      const date = new Date(twelveMonthsAgo.getFullYear(), twelveMonthsAgo.getMonth() + i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleString('pt-BR', { month: 'short' });
      monthlyData[monthKey] = { month: monthName.charAt(0).toUpperCase() + monthName.slice(1), Receitas: 0, Despesas: 0 };
    }

    filteredTransactions.forEach(t => {
      const paymentDate = parseDateString(t.paymentDate);
       const status = String(t.status || '').toLowerCase();

      if (status !== 'paid' || !paymentDate || paymentDate < twelveMonthsAgo) {
        return;
      }
      const monthKey = `${paymentDate.getFullYear()}-${String(paymentDate.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyData[monthKey]) {
        const amount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
        if (String(t.type).toLowerCase() === 'revenue') {
          monthlyData[monthKey].Receitas += amount;
        } else {
          monthlyData[monthKey].Despesas += amount;
        }
      }
    });
    return Object.values(monthlyData);
  }, [filteredTransactions]);


  const chartConfig = {
    Receitas: { label: "Receitas", color: "hsl(var(--chart-2))" },
    Despesas: { label: "Despesas", color: "hsl(var(--chart-5))" },
  } satisfies ChartConfig;

  if (areObrasLoading || areTransactionsLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline">Fluxo de Caixa (Cash Flow)</h1>
          <p className="text-muted-foreground">Acompanhamento de entradas e saídas. Vital para a gestão de liquidez.</p>
        </div>
         <SearchableSelect
            id="obra-filter-fluxo"
            options={obraOptions}
            value={selectedObraId}
            onChange={setSelectedObraId}
            placeholder="Filtrar por obra..."
            className="w-[300px]"
          />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Receitas (Realizadas)</CardTitle>
                <TrendingUp className="h-5 w-5 text-green-500" />
            </CardHeader>
            <CardContent>
                <div className="text-3xl font-bold text-green-600">{totalReceitas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Despesas (Realizadas)</CardTitle>
                <TrendingDown className="h-5 w-5 text-red-500" />
            </CardHeader>
            <CardContent>
                <div className="text-3xl font-bold text-red-500">{totalDespesas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Saldo Realizado</CardTitle>
                <DollarSign className="h-5 w-5 text-blue-500" />
            </CardHeader>
            <CardContent>
                <div className="text-3xl font-bold text-blue-600">{saldoRealizado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
      </div>
      
        <Card>
            <CardHeader>
                <CardTitle>Fluxo de Caixa Mensal</CardTitle>
                <CardDescription>Receitas vs Despesas (pagas) nos últimos 12 meses</CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <ChartContainer config={chartConfig} className="h-[400px] w-full">
                    <AreaChart accessibilityLayer data={cashFlowData} margin={{ left: 12, right: 24, top: 10, bottom: 10 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis
                            dataKey="month"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            tickFormatter={(value) => value.slice(0, 3)}
                        />
                         <YAxis tickFormatter={(value) => `R$${Number(value) / 1000}k`} />
                        <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Area dataKey="Receitas" type="natural" fill="var(--color-Receitas)" fillOpacity={0.4} stroke="var(--color-Receitas)" stackId="a" />
                        <Area dataKey="Despesas" type="natural" fill="var(--color-Despesas)" fillOpacity={0.4} stroke="var(--color-Despesas)" stackId="a" />
                    </AreaChart>
                </ChartContainer>
            </CardContent>
        </Card>
    </div>
  );
};
