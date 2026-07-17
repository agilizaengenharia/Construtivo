'use client';

import { useCollection, useUser, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import type { Obra, Transacao, Categoria, Pessoa } from "@/lib/types";
import { Loader2, Settings2, TrendingUp, TrendingDown, DollarSign, Calendar } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent
} from "@/components/ui/chart";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { parseDateString } from "@/lib/utils";
import { FinancialAlerts } from "@/components/dashboard/financial-alerts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


const statusTextMap: Record<Obra['status'], string> = {
  ongoing: 'Em Andamento',
  completed: 'Concluída',
  planning: 'Planejamento',
  'on-hold': 'Em Espera',
};

const ObraProgressCard = ({ obra }: { obra: Obra }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!obra.startDate || !obra.endDate || isNaN(new Date(obra.startDate).getTime()) || isNaN(new Date(obra.endDate).getTime())) {
      setProgress(0);
      return;
    }
    const start = new Date(obra.startDate).getTime();
    const end = new Date(obra.endDate).getTime();
    const now = new Date().getTime();

    if (now < start) {
      setProgress(0);
      return;
    }
    if (now > end) {
      setProgress(100);
      return;
    }

    const totalDuration = end - start;
    if (totalDuration <= 0) {
      setProgress(100);
      return;
    }

    const elapsedDuration = now - start;
    const calculatedProgress = Math.round((elapsedDuration / totalDuration) * 100);
    setProgress(calculatedProgress);
  }, [obra.startDate, obra.endDate]);

  return (
    <Link href={`/dashboard/obras/${obra.id}`} key={obra.id} className="block p-4 rounded-lg border hover:bg-muted/50">
      <p className="font-semibold truncate">{obra.name}</p>
      <div className="flex items-center justify-between text-sm text-muted-foreground mt-1">
          <Badge variant="secondary">{statusTextMap.ongoing}</Badge>
          <span>{progress}% concluído</span>
      </div>
      <Progress value={progress} className="h-1 mt-2" />
    </Link>
  );
};

export default function DashboardExecutivoPage() {
  const { isUserLoading } = useUser();
  const firestore = useFirestore();
  const [futureMonths, setFutureMonths] = useState(3);

  const obrasQuery = useMemo(() => collection(firestore, "db_obras"), [firestore]);
  const { data: obras, isLoading: areObrasLoading } = useCollection<Obra>(obrasQuery);

  const transactionsQuery = useMemo(() => collection(firestore, "db_transactions"), [firestore]);
  const { data: transactions, isLoading: areTransactionsLoading } = useCollection<Transacao>(transactionsQuery);

  const categoriasQuery = useMemo(() => collection(firestore, 'db_categorias'), [firestore]);
  const { data: categoriasData, isLoading: areCategoriasLoading } = useCollection<Categoria>(categoriasQuery);

  const pessoasQuery = useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData, isLoading: arePessoasLoading } = useCollection<Pessoa>(pessoasQuery);


  let totalReceitas = 0;
  let totalDespesas = 0;

  if (transactions) {
    for (const t of transactions) {
      const status = String(t.status || '').toLowerCase();
      if (status === 'paid') {
        const paidAmount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
        const type = String(t.type || '').toLowerCase();
        if (type === 'revenue') {
          totalReceitas += paidAmount;
        } else if (type === 'expense') {
          totalDespesas += paidAmount;
        }
      }
    }
  }
  const saldo = totalReceitas - totalDespesas;

  const futureReceivables = useMemo(() => {
    if (!transactions) return 0;
    const now = new Date();
    const limitDate = new Date();
    limitDate.setMonth(now.getMonth() + futureMonths);

    return transactions
        .filter(t => {
            const type = String(t.type || '').toLowerCase();
            const status = String(t.status || '').toLowerCase();
            if (type !== 'revenue' || status !== 'pending') return false;
            
            const tDate = parseDateString(t.date || t.dueDate);
            if (!tDate) return false;
            
            return tDate >= now && tDate <= limitDate;
        })
        .reduce((sum, t) => sum + (t.value || t.amount || 0), 0);
  }, [transactions, futureMonths]);
  
  const obrasStatusPieConfig: ChartConfig = {
    "em-andamento": { label: "Em Andamento", color: "hsl(var(--chart-1))" },
    "concluido": { label: "Concluído", color: "hsl(var(--chart-2))" },
    "planejamento": { label: "Planejamento", color: "hsl(var(--chart-4))" },
    "pausado": { label: "Pausado", color: "hsl(var(--chart-5))" },
  };

  const obrasStatusData = useMemo(() => {
    if (!obras) return [];
    const counts = {
      ongoing: 0,
      completed: 0,
      planning: 0,
      'on-hold': 0,
    };
    obras.forEach(obra => {
      counts[obra.status]++;
    });
    return [
      { name: 'em-andamento', label: "Em Andamento", value: counts.ongoing },
      { name: 'concluido', label: "Concluído", value: counts.completed },
      { name: 'planejamento', label: "Planejamento", value: counts.planning },
      { name: 'pausado', label: "Pausado", value: counts['on-hold'] },
    ].filter(item => item.value > 0);
  }, [obras]);

  const ongoingObras = obras ? obras.filter(o => String(o.status || '').toLowerCase() === 'ongoing') : [];
  
  const cashFlowConfig = {
    revenue: { label: "Receitas", color: "hsl(var(--chart-2))" },
    expense: { label: "Despesas", color: "hsl(var(--chart-5))" },
  } satisfies ChartConfig;

  const cashFlowData = useMemo(() => {
    if (!transactions) return [];
    const monthlyData: { [key: string]: { month: string; revenue: number; expense: number } } = {};
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    for (let i = 0; i < 6; i++) {
        const date = new Date(sixMonthsAgo.getFullYear(), sixMonthsAgo.getMonth() + i, 1);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthName = date.toLocaleString('pt-BR', { month: 'short' });
        monthlyData[monthKey] = { month: monthName.charAt(0).toUpperCase() + monthName.slice(1), revenue: 0, expense: 0 };
    }

    transactions.forEach(t => {
        const paymentDate = parseDateString(t.paymentDate);
        if (String(t.status).toLowerCase() !== 'paid' || !paymentDate || paymentDate < sixMonthsAgo) {
            return;
        }

        const monthKey = `${paymentDate.getFullYear()}-${String(paymentDate.getMonth() + 1).padStart(2, '0')}`;
        if (monthlyData[monthKey]) {
            const paidAmount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
            const type = String(t.type).toLowerCase();
            if (type === 'revenue') {
                monthlyData[monthKey].revenue += paidAmount;
            } else if (type === 'expense') {
                monthlyData[monthKey].expense += paidAmount;
            }
        }
    });

    return Object.values(monthlyData);
  }, [transactions]);
  
  const expenseByCategoryData = useMemo(() => {
    if (!transactions || !categoriasData) return [];
    const categoryTotals: { [key: string]: number } = {};
    const categoryMap = new Map(categoriasData.map(c => [c.id, c.name]));


    transactions.forEach(t => {
        const type = String(t.type).toLowerCase();
        const status = String(t.status).toLowerCase();
        if (type === 'expense' && status === 'paid') {
            const categoryId = t.categoryId ?? t.category;
            if (categoryId) {
                const paidAmount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
                categoryTotals[categoryId] = (categoryTotals[categoryId] || 0) + paidAmount;
            }
        }
    });
    
    return Object.entries(categoryTotals)
        .map(([categoryId, total]) => ({
            name: categoryMap.get(categoryId) || 'Outros',
            value: total,
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);
  }, [transactions, categoriasData]);

  const expenseChartConfig = useMemo(() => {
    const config: ChartConfig = {};
    expenseByCategoryData.forEach((item, index) => {
        config[item.name] = {
            label: item.name,
            color: `hsl(var(--chart-${(index % 5) + 1}))`,
        };
    });
    return config;
  }, [expenseByCategoryData]);
  
  const revenueByClientData = useMemo(() => {
    if (!transactions || !pessoasData) return [];
    const clientTotals: { [key: string]: number } = {};
    const clientMap = new Map(pessoasData.map(p => [p.id, p.name]));

    transactions.forEach(t => {
        const type = String(t.type).toLowerCase();
        const status = String(t.status).toLowerCase();
        if (type === 'revenue' && status === 'paid') {
            const clientId = t.clientId ?? t.fornecedor_cliente;
            const clientName = t.clientName ?? (clientId ? clientMap.get(clientId) : 'Desconhecido');
            
            if (clientName) {
                const paidAmount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
                clientTotals[clientName] = (clientTotals[clientName] || 0) + paidAmount;
            }
        }
    });

    return Object.entries(clientTotals)
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
  }, [transactions, pessoasData]);


  if (isUserLoading || areObrasLoading || areTransactionsLoading || areCategoriasLoading || arePessoasLoading) {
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
          <h1 className="text-3xl font-bold font-headline">Dashboard Executivo</h1>
          <p className="text-muted-foreground">
            Visão consolidada com os números vitais da empresa.
          </p>
        </div>
        <Button variant="outline"><Settings2 className="mr-2 h-4 w-4" /> Personalizar</Button>
      </div>

      <FinancialAlerts />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-primary/5">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    Receitas (Realizado)
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold font-headline text-green-600">{totalReceitas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
        <Card className="bg-primary/5">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-red-600" />
                    Despesas (Realizado)
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold font-headline text-red-600">{totalDespesas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
        <Card className="bg-primary/5">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-blue-600" />
                    Saldo Líquido
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold font-headline text-blue-600">{saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
            </CardContent>
        </Card>
        <Card className="bg-primary/5 border-primary/20">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    Recebimentos Futuros
                </CardTitle>
                <Select value={futureMonths.toString()} onValueChange={(v) => setFutureMonths(parseInt(v))}>
                    <SelectTrigger className="h-7 w-[80px] text-[10px] font-bold uppercase">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="1">1 Mês</SelectItem>
                        <SelectItem value="3">3 Meses</SelectItem>
                        <SelectItem value="6">6 Meses</SelectItem>
                        <SelectItem value="12">1 Ano</SelectItem>
                    </SelectContent>
                </Select>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold font-headline text-primary">
                    {futureReceivables.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <p className="text-[10px] text-muted-foreground mt-1 uppercase font-bold tracking-wider">Projeção p/ os próximos {futureMonths} {futureMonths === 1 ? 'mês' : 'meses'}</p>
            </CardContent>
        </Card>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Fluxo de Caixa</CardTitle>
                <CardDescription>Receitas vs. Despesas (pagas) nos últimos 6 meses</CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <ChartContainer config={cashFlowConfig} className="h-96 w-full">
                    <BarChart data={cashFlowData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="month" tickLine={false} tickMargin={10} axisLine={false} />
                        <YAxis tickFormatter={(value) => `R$${Number(value)/1000}k`} />
                        <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent
                                formatter={(value, name) => (
                                    <div className="flex items-center">
                                        <div className={`w-2.5 h-2.5 rounded-full mr-2 bg-[--color-${name}]`} />
                                        <span>{`${cashFlowConfig[name as keyof typeof cashFlowConfig]?.label}: ${Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`}</span>
                                    </div>
                                )}
                            />}
                        />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
                        <Bar dataKey="expense" fill="var(--color-expense)" radius={4} />
                    </BarChart>
                </ChartContainer>
            </CardContent>
        </Card>
        <div className="space-y-8">
            <Card>
                <CardHeader>
                    <CardTitle>Status das Obras</CardTitle>
                    <CardDescription>Distribuição atual das obras</CardDescription>
                </CardHeader>
                <CardContent>
                    <ChartContainer config={obrasStatusPieConfig} className="mx-auto aspect-square h-48">
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                        <Pie data={obrasStatusData} dataKey="value" nameKey="name" innerRadius={40}>
                           {obrasStatusData.map((entry) => (
                            <Cell key={entry.name} fill={`var(--color-${entry.name})`} />
                          ))}
                        </Pie>
                         <ChartLegend content={<ChartLegendContent nameKey="label" />} />
                      </PieChart>
                    </ChartContainer>
                </CardContent>
            </Card>
             <Card>
                <CardHeader>
                    <CardTitle>Obras em Andamento</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {ongoingObras.length > 0 ? ongoingObras.slice(0, 4).map(obra => (
                        <ObraProgressCard key={obra.id} obra={obra} />
                    )) : (
                        <p className="text-sm text-muted-foreground text-center py-4">Nenhuma obra em andamento.</p>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
              <CardHeader>
                  <CardTitle>Despesas por Categoria</CardTitle>
                  <CardDescription>Distribuição das despesas pagas no período total.</CardDescription>
              </CardHeader>
              <CardContent>
                    {expenseByCategoryData.length > 0 ? (
                        <ChartContainer
                            config={expenseChartConfig}
                            className="mx-auto aspect-square h-80"
                        >
                            <PieChart>
                            <ChartTooltip
                                cursor={false}
                                content={<ChartTooltipContent hideLabel />}
                            />
                            <Pie
                                data={expenseByCategoryData}
                                dataKey="value"
                                nameKey="name"
                                innerRadius={60}
                                strokeWidth={5}
                            >
                                {expenseByCategoryData.map((entry, index) => (
                                    <Cell
                                    key={`cell-${index}`}
                                    fill={expenseChartConfig[entry.name]?.color}
                                    />
                                ))}
                            </Pie>
                            <ChartLegend
                                content={<ChartLegendContent nameKey="name" />}
                            />
                            </PieChart>
                        </ChartContainer>
                    ) : (
                        <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
                            Nenhuma despesa registrada para exibir.
                        </div>
                    )}
              </CardContent>
          </Card>
          
          <Card>
              <CardHeader>
                  <CardTitle>Receitas por Cliente</CardTitle>
                  <CardDescription>Maiores clientes por receita recebida.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {revenueByClientData.length > 0 ? (
                    revenueByClientData.map((client) => (
                        <div key={client.name} className="flex items-center justify-between">
                            <span className="text-sm font-medium truncate">{client.name}</span>
                            <span className="text-sm font-semibold text-green-600">
                                {client.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </span>
                        </div>
                    ))
                ) : (
                    <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
                        Nenhuma receita registrada para exibir.
                    </div>
                )}
              </CardContent>
          </Card>
      </div>
    </div>
  );
}
