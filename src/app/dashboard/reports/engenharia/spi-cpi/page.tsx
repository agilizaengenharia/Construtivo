'use client';
import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Filter, CheckCircle, TrendingUp, TrendingDown } from "lucide-react";
import { useCollection, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import { Obra } from "@/lib/types";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ReferenceLine } from 'recharts';
import { cn } from '@/lib/utils';
import { SearchableSelect } from '@/components/ui/searchable-select';

// Mock data
const spiCpiData = [
  { month: 'Jan', spi: 0.95, cpi: 1.05 },
  { month: 'Fev', spi: 0.98, cpi: 1.02 },
  { month: 'Mar', spi: 1.0, cpi: 1.0 },
  { month: 'Abr', spi: 1.02, cpi: 0.98 },
  { month: 'Mai', spi: 1.05, cpi: 0.97 },
  { month: 'Jun', spi: 1.03, cpi: 0.99 },
];

const chartConfig = {
  spi: { label: 'SPI (Prazo)', color: 'hsl(var(--chart-2))' },
  cpi: { label: 'CPI (Custo)', color: 'hsl(var(--chart-1))' },
} satisfies ChartConfig;

const mockSpi = 1.03;
const mockCpi = 0.99;
const mockVA = 515000;
const mockCR = 520000;

const getStatus = (value: number) => {
    if (value > 1) return { text: "Adiantado", color: "text-green-600", icon: TrendingUp };
    if (value < 1) return { text: "Atrasado", color: "text-red-600", icon: TrendingDown };
    return { text: "No prazo", color: "text-gray-600", icon: CheckCircle };
};

const getCostStatus = (value: number) => {
    if (value > 1) return { text: "Abaixo do Custo", color: "text-green-600", icon: TrendingUp };
    if (value < 1) return { text: "Acima do Custo", color: "text-red-600", icon: TrendingDown };
    return { text: "No Orçamento", color: "text-gray-600", icon: CheckCircle };
};


export default function SpiCpiPage() {
    const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
    const firestore = useFirestore();
    const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
    const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

    const obraOptions = React.useMemo(() => obrasData?.map(o => ({ value: o.id, label: o.name })) || [], [obrasData]);

    const spiStatus = getStatus(mockSpi);
    const cpiStatus = getCostStatus(mockCpi);

  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">Índices SPI & CPI</h1>
            <p className="text-muted-foreground">
                Índices de Desempenho de Prazo (SPI) e de Custo (CPI) para avaliar o andamento do projeto.
            </p>
        </div>

         <Card>
            <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" /> Filtros
            </CardTitle>
            </CardHeader>
            <CardContent>
            <div className="max-w-sm">
                <SearchableSelect
                    id="obra-filter-spi-cpi"
                    options={obraOptions}
                    value={selectedObraId}
                    onChange={setSelectedObraId}
                    placeholder="Filtrar por obra..."
                />
            </div>
            </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">SPI (Índice de Prazo)</CardTitle>
                    <spiStatus.icon className={cn("h-4 w-4 text-muted-foreground", spiStatus.color)} />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{mockSpi.toFixed(2)}</div>
                    <p className={cn("text-xs", spiStatus.color)}>{spiStatus.text}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">CPI (Índice de Custo)</CardTitle>
                    <cpiStatus.icon className={cn("h-4 w-4 text-muted-foreground", cpiStatus.color)} />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{mockCpi.toFixed(2)}</div>
                    <p className={cn("text-xs", cpiStatus.color)}>{cpiStatus.text}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">VA (Valor Agregado)</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{mockVA.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</div>
                    <p className="text-xs text-muted-foreground">Trabalho realizado até agora</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">CR (Custo Real)</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{mockCR.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</div>
                    <p className="text-xs text-muted-foreground">Custo real incorrido</p>
                </CardContent>
            </Card>
        </div>
        
        <Card>
            <CardHeader>
                <CardTitle>Evolução dos Índices</CardTitle>
                <CardDescription>Acompanhamento mensal dos índices SPI e CPI.</CardDescription>
            </CardHeader>
            <CardContent>
                <ChartContainer config={chartConfig} className="h-80 w-full">
                    <LineChart data={spiCpiData} margin={{ left: 12, right: 12, top: 10, bottom: 10 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                        <YAxis domain={[0.8, 1.2]} tickLine={false} axisLine={false} />
                        <ChartTooltip cursor={true} content={<ChartTooltipContent indicator="line" />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <ReferenceLine y={1} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                        <Line dataKey="spi" type="monotone" stroke="var(--color-spi)" strokeWidth={2} dot={true} />
                        <Line dataKey="cpi" type="monotone" stroke="var(--color-cpi)" strokeWidth={2} dot={true} />
                    </LineChart>
                </ChartContainer>
            </CardContent>
        </Card>
    </div>
  );
}
