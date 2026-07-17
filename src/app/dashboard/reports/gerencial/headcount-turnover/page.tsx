'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReportPlaceholder } from "@/components/reports/report-placeholder";
import { Users, UserMinus, UserPlus, Loader2, Wallet } from "lucide-react";
import { useCollection, useFirestore } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Pessoa } from '@/lib/types';
import { subDays } from 'date-fns';
import { parseDateString } from '@/lib/utils';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartConfig } from '@/components/ui/chart';


type TurnoverStats = {
  activeEmployees: number;
  admissionsLast30Days: number;
  terminationsLast30Days: number;
  turnoverRate: number;
  monthlyPayrollCost: number;
  salaryData: { name: string; salario: number }[];
};

const initialStats: TurnoverStats = {
  activeEmployees: 0,
  admissionsLast30Days: 0,
  terminationsLast30Days: 0,
  turnoverRate: 0,
  monthlyPayrollCost: 0,
  salaryData: [],
};

const chartConfig = {
  salario: {
    label: "Salário",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

export default function HeadcountTurnoverPage() {
  const firestore = useFirestore();
  const funcionariosQuery = React.useMemo(() => query(collection(firestore, 'db_pessoas'), where('isFuncionario', '==', true)), [firestore]);
  const { data: funcionariosData, isLoading: isLoadingData } = useCollection<Pessoa>(funcionariosQuery);

  const [stats, setStats] = React.useState<TurnoverStats>(initialStats);
  const [isCalculating, setIsCalculating] = React.useState(true);
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  React.useEffect(() => {
    if (!isMounted || isLoadingData) {
        return;
    }
    
    if (!funcionariosData) {
        setStats(initialStats);
        setIsCalculating(false);
        return;
    }

    setIsCalculating(true);
    const today = new Date();
    const thirtyDaysAgo = subDays(today, 30);
    today.setHours(23, 59, 59, 999);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const activeEmployeesList = funcionariosData.filter(f => f.status === 'Ativo');
    
    const admissionsLast30Days = funcionariosData.filter(f => {
      const admissionDate = parseDateString(f.admissionDate);
      return admissionDate && admissionDate >= thirtyDaysAgo && admissionDate <= today;
    }).length;

    const terminationsLast30Days = funcionariosData.filter(f => {
      const dismissalDate = parseDateString(f.dismissalDate);
      return f.status === 'Inativo' && dismissalDate && dismissalDate >= thirtyDaysAgo && dismissalDate <= today;
    }).length;
    
    const activeEmployees = activeEmployeesList.length;

    const employeesAtStartOfPeriod = funcionariosData.filter(f => {
      const admissionDate = parseDateString(f.admissionDate);
      if (!admissionDate || admissionDate >= thirtyDaysAgo) return false;
      
      const dismissalDate = parseDateString(f.dismissalDate);
      if (dismissalDate && dismissalDate < thirtyDaysAgo) return false;

      return true;
    }).length;
    
    const avgEmployees = (employeesAtStartOfPeriod + activeEmployees) / 2;
    const turnoverRate = avgEmployees > 0 ? (terminationsLast30Days / avgEmployees) * 100 : 0;
    
    const monthlyPayrollCost = activeEmployeesList.reduce((acc, f) => acc + (f.salario || 0), 0);

    const salaryData = activeEmployeesList
      .filter(f => f.salario && f.salario > 0)
      .sort((a,b) => (b.salario || 0) - (a.salario || 0))
      .slice(0, 10)
      .map(f => ({ name: f.name.split(' ')[0], salario: f.salario || 0 }));

    setStats({
      activeEmployees,
      admissionsLast30Days,
      terminationsLast30Days,
      turnoverRate,
      monthlyPayrollCost,
      salaryData
    });
    setIsCalculating(false);
  }, [isMounted, funcionariosData, isLoadingData]);
  
  const isLoading = isLoadingData || isCalculating;

  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">Headcount &amp; Turnover</h1>
            <p className="text-muted-foreground">
                Acompanhamento do custo de folha de pagamento e da rotatividade de funcionários.
            </p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Headcount Atual</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : (
                  <div className="text-2xl font-bold">{stats.activeEmployees}</div>
                )}
                <p className="text-xs text-muted-foreground">Funcionários ativos no momento</p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Custo de Folha (Mensal)</CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : (
                  <div className="text-2xl font-bold">{stats.monthlyPayrollCost.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL'})}</div>
                )}
                <p className="text-xs text-muted-foreground">Soma dos salários dos funcionários ativos</p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Admissões (Últimos 30d)</CardTitle>
                <UserPlus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : (
                  <div className="text-2xl font-bold">{stats.admissionsLast30Days}</div>
                )}
                <p className="text-xs text-muted-foreground">Novos funcionários no período</p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Turnover (Últimos 30d)</CardTitle>
                <UserMinus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : (
                  <div className="text-2xl font-bold">{stats.turnoverRate.toFixed(1)}%</div>
                )}
                <p className="text-xs text-muted-foreground">{stats.terminationsLast30Days} demissões no período</p>
            </CardContent>
          </Card>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Distribuição Salarial</CardTitle>
                <p className="text-sm text-muted-foreground">
                    Maiores salários entre os funcionários ativos.
                </p>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="flex h-80 justify-center items-center"><Loader2 className="h-8 w-8 animate-spin"/></div>
                ) : stats.salaryData.length > 0 ? (
                    <ChartContainer config={chartConfig} className="h-80 w-full">
                        <BarChart data={stats.salaryData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                            <CartesianGrid vertical={false} />
                            <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                            <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `R$${Number(value) / 1000}k`} />
                            <ChartTooltip content={<ChartTooltipContent formatter={(value) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} />} />
                            <Bar dataKey="salario" fill="var(--color-salario)" radius={4} />
                        </BarChart>
                    </ChartContainer>
                ) : (
                    <div className="flex h-80 justify-center items-center">
                        <p className="text-muted-foreground">Nenhum dado de salário disponível para exibir.</p>
                    </div>
                )}
            </CardContent>
        </Card>

        <ReportPlaceholder
            title="Análise de Custo de Folha e Evolução"
            description="Para uma análise mais profunda, o sistema precisa de um histórico de custos e dados evolutivos."
            requirements={[
                "Adicionar o custo mensal da folha de pagamento como um indicador chave histórico.",
                "Criar gráficos para visualizar a evolução do headcount, turnover e custo de folha ao longo do tempo.",
                "Implementar uma rotina de backend para agregar e armazenar snapshots mensais desses dados.",
            ]}
        />
    </div>
  );
}
