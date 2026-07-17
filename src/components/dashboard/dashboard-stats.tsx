'use client';

import { useCollection, useUser, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import type { Obra, Transacao } from "@/lib/types";
import { Loader2, Settings2, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { useMemo } from "react";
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
import { PieChart, Pie, Cell } from 'recharts';
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";

const statusTextMap: Record<Obra['status'], string> = {
  ongoing: 'Em Andamento',
  completed: 'Concluída',
  planning: 'Planejamento',
  'on-hold': 'Em Espera',
};

function calculateProgress(startDate: string, endDate: string): number {
    if (!startDate || !endDate || isNaN(new Date(startDate).getTime()) || isNaN(new Date(endDate).getTime())) return 0;
    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    const now = new Date().getTime();

    if (now < start) return 0;
    if (now > end) return 100;

    const totalDuration = end - start;
    if (totalDuration <= 0) return 100;
    
    const elapsedDuration = now - start;

    return Math.round((elapsedDuration / totalDuration) * 100);
}


export default function DashboardPage() {
  const { isUserLoading } = useUser();
  const firestore = useFirestore();

  const obrasQuery = useMemo(() => collection(firestore, "db_obras"), [firestore]);
  const { data: obras, isLoading: areObrasLoading } = useCollection<Obra>(obrasQuery);

  const transactionsQuery = useMemo(() => collection(firestore, "db_transactions"), [firestore]);
  const { data: transactions, isLoading: areTransactionsLoading } = useCollection<Transacao>(transactionsQuery);

  const { totalReceitas, totalDespesas, saldo } = useMemo(() => {
    if (!transactions) return { totalReceitas: 0, totalDespesas: 0, saldo: 0 };
    const receitas = transactions.filter(t => t.type === 'revenue' && t.status === 'paid').reduce((sum, t) => sum + (t.paidAmount || t.amount), 0);
    const despesas = transactions.filter(t => t.type === 'expense' && t.status === 'paid').reduce((sum, t) => sum + (t.paidAmount || t.amount), 0);
    return {
      totalReceitas: receitas,
      totalDespesas: despesas,
      saldo: receitas - despesas,
    };
  }, [transactions]);
  
  const chartConfig = {
    "Em Andamento": { label: "Em Andamento", color: "hsl(var(--chart-1))" },
    "Concluído": { label: "Concluído", color: "hsl(var(--chart-2))" },
    "Planejamento": { label: "Planejamento", color: "hsl(var(--chart-4))" },
    "Pausado": { label: "Pausado", color: "hsl(var(--chart-5))" },
  } satisfies ChartConfig;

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
      { name: 'Em Andamento', value: counts.ongoing },
      { name: 'Concluído', value: counts.completed },
      { name: 'Planejamento', value: counts.planning },
      { name: 'Pausado', value: counts['on-hold'] },
    ].filter(item => item.value > 0);
  }, [obras]);

  const ongoingObras = useMemo(() => {
    if (!obras) return [];
    return obras.filter(o => o.status === 'ongoing');
  }, [obras]);

  if (isUserLoading || areObrasLoading || areTransactionsLoading) {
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
          <h1 className="text-3xl font-bold font-headline">Início</h1>
          <p className="text-muted-foreground">
            Uma visão geral do seu negócio
          </p>
        </div>
        <Button variant="outline"><Settings2 className="mr-2 h-4 w-4" /> Personalizar</Button>
      </div>

      <Card>
        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x">
          <div className="py-4 md:py-0 md:px-4 flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
            <div>
                <p className="text-sm text-muted-foreground">Receitas</p>
                <p className="text-2xl font-bold font-headline text-green-600">{totalReceitas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
            </div>
          </div>
           <div className="py-4 md:py-0 md:px-4 flex items-center gap-4">
             <div className="p-3 bg-red-100 rounded-lg">
                <TrendingDown className="h-6 w-6 text-red-600" />
            </div>
             <div>
                <p className="text-sm text-muted-foreground">Despesas</p>
                <p className="text-2xl font-bold font-headline text-red-600">{totalDespesas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
            </div>
          </div>
           <div className="py-4 md:py-0 md:px-4 flex items-center gap-4">
             <div className="p-3 bg-blue-100 rounded-lg">
                <DollarSign className="h-6 w-6 text-blue-600" />
            </div>
             <div>
                <p className="text-sm text-muted-foreground">Saldo</p>
                <p className="text-2xl font-bold font-headline text-blue-600">{saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Fluxo de Caixa</CardTitle>
                <CardDescription>Receitas vs. Despesas (pagas) nos últimos 6 meses</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm h-96">
                    <div className="flex flex-col items-center gap-1 text-center">
                    <h3 className="text-2xl font-bold tracking-tight">Em Breve</h3>
                    <p className="text-sm text-muted-foreground">Gráfico de fluxo de caixa em desenvolvimento.</p>
                    </div>
                </div>
            </CardContent>
        </Card>
        <div className="space-y-8">
            <Card>
                <CardHeader>
                    <CardTitle>Status das Obras</CardTitle>
                    <CardDescription>Distribuição atual das obras</CardDescription>
                </CardHeader>
                <CardContent>
                    <ChartContainer config={chartConfig} className="mx-auto aspect-square h-48">
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
                        <Pie data={obrasStatusData} dataKey="value" nameKey="name" innerRadius={40}>
                           {obrasStatusData.map((entry) => (
                            <Cell key={entry.name} fill={`var(--color-${entry.name})`} />
                          ))}
                        </Pie>
                         <ChartLegend content={<ChartLegendContent nameKey="name" />} className="flex-wrap" />
                      </PieChart>
                    </ChartContainer>
                </CardContent>
            </Card>
             <Card>
                <CardHeader>
                    <CardTitle>Obras em Andamento</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {ongoingObras.length > 0 ? ongoingObras.slice(0, 4).map(obra => {
                        const progress = calculateProgress(obra.startDate, obra.endDate);
                        return (
                            <Link href={`/dashboard/obras/${obra.id}`} key={obra.id} className="block p-4 rounded-lg border hover:bg-muted/50">
                                <p className="font-semibold truncate">{obra.name}</p>
                                <div className="flex items-center justify-between text-sm text-muted-foreground mt-1">
                                    <Badge variant="secondary">{statusTextMap[obra.status]}</Badge>
                                    <span>{progress}% concluído</span>
                                </div>
                                <Progress value={progress} className="h-1 mt-2" />
                            </Link>
                        )
                    }) : (
                        <p className="text-sm text-muted-foreground text-center py-4">Nenhuma obra em andamento.</p>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>
    </div>
  );
}
