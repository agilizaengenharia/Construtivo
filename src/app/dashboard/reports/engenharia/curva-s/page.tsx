'use client';
import * as React from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Filter, Percent, CalendarDays } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Obra } from '@/lib/types';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine, Label } from 'recharts';
import { Progress } from '@/components/ui/progress';
import { SearchableSelect } from '@/components/ui/searchable-select';

// Mock data for the chart
const curvaSData = [
  { month: 'Jan', fisicoPlanejado: 5, fisicoRealizado: 3, financeiroPlanejado: 4, financeiroRealizado: 2 },
  { month: 'Fev', fisicoPlanejado: 15, fisicoRealizado: 12, financeiroPlanejado: 12, financeiroRealizado: 10 },
  { month: 'Mar', fisicoPlanejado: 30, fisicoRealizado: 25, financeiroPlanejado: 28, financeiroRealizado: 30 },
  { month: 'Abr', fisicoPlanejado: 50, fisicoRealizado: 45, financeiroPlanejado: 45, financeiroRealizado: 48 },
  { month: 'Mai', fisicoPlanejado: 70, fisicoRealizado: 60, financeiroPlanejado: 65, financeiroRealizado: 70 },
  { month: 'Jun', fisicoPlanejado: 85, fisicoRealizado: 80, financeiroPlanejado: 80, financeiroRealizado: 85 },
  { month: 'Jul', fisicoPlanejado: 95, fisicoRealizado: 92, financeiroPlanejado: 93, financeiroRealizado: 94 },
  { month: 'Ago', fisicoPlanejado: 100, fisicoRealizado: 100, financeiroPlanejado: 100, financeiroRealizado: 100 },
];

const chartConfig = {
  fisicoPlanejado: { label: 'Físico Planejado', color: 'hsl(var(--chart-2))' },
  fisicoRealizado: { label: 'Físico Realizado', color: 'hsl(var(--chart-1))' },
  financeiroPlanejado: { label: 'Financeiro Planejado', color: 'hsl(var(--chart-5))' },
  financeiroRealizado: { label: 'Financeiro Realizado', color: 'hsl(var(--chart-3))' },
} satisfies ChartConfig;


export default function CurvaSPage() {
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const firestore = useFirestore();
  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

  const obraOptions = React.useMemo(() => obrasData?.map(o => ({ value: o.id, label: o.name })) || [], [obrasData]);

  // Mock data for stats - in a real scenario, this would come from the backend aggregation
  const avancoFisicoRealizado = 80;
  const avancoFisicoPlanejado = 85;
  const custoRealizado = 1700000;
  const custoOrcadoTotal = 2000000;
  const avancoFinanceiroRealizado = (custoRealizado / custoOrcadoTotal) * 100;


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Curva S (Físico vs. Financeiro)</h1>
        <p className="text-muted-foreground">
          Comparativo entre o avanço físico do projeto e o percentual do orçamento gasto.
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
                id="obra-filter-curva-s"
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
                <CardTitle className="text-sm font-medium">Avanço Físico Planejado</CardTitle>
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{avancoFisicoPlanejado}%</div>
                <Progress value={avancoFisicoPlanejado} className="h-2 mt-2" />
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Avanço Físico Realizado</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{avancoFisicoRealizado}%</div>
                <Progress value={avancoFisicoRealizado} className="h-2 mt-2" />
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Custo Orçado Total</CardTitle>
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{custoOrcadoTotal.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</div>
            </CardContent>
        </Card>
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">% Financeiro Realizado</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{avancoFinanceiroRealizado.toFixed(1)}%</div>
                <p className="text-xs text-muted-foreground">{custoRealizado.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} gastos</p>
            </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Gráfico da Curva S</CardTitle>
          <CardDescription>
            Análise do avanço físico e financeiro ao longo do tempo.
          </CardDescription>
        </CardHeader>
        <CardContent className="pl-2">
          <ChartContainer config={chartConfig} className="h-[450px] w-full">
            <AreaChart accessibilityLayer data={curvaSData} margin={{ left: 12, right: 24, top: 10, bottom: 20 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis
                tickFormatter={(value) => `${value}%`}
                tickLine={false}
                axisLine={false}
                width={40}
              />
              <ChartTooltip cursor={true} content={<ChartTooltipContent indicator="line" />} />
              <ChartLegend content={<ChartLegendContent />} />
              
              {/* Planned Physical */}
              <Area dataKey="fisicoPlanejado" type="monotone" fill="var(--color-fisicoPlanejado)" fillOpacity={0.2} stroke="var(--color-fisicoPlanejado)" strokeDasharray="5 5" />
              {/* Realized Physical */}
              <Area dataKey="fisicoRealizado" type="monotone" fill="var(--color-fisicoRealizado)" fillOpacity={0.4} stroke="var(--color-fisicoRealizado)" />

              {/* Planned Financial - usually shown as a line on S-curve charts */}
              <Area dataKey="financeiroPlanejado" type="monotone" fill="var(--color-financeiroPlanejado)" fillOpacity={0.2} stroke="var(--color-financeiroPlanejado)" strokeDasharray="5 5" />
              {/* Realized Financial */}
              <Area dataKey="financeiroRealizado" type="monotone" fill="var(--color-financeiroRealizado)" fillOpacity={0.4} stroke="var(--color-financeiroRealizado)" />

              <ReferenceLine y={100} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
              <ReferenceLine x="Jun" stroke="hsl(var(--primary))" strokeDasharray="3 3" >
                 <Label value="Data Atual" position="insideBottom" fill="hsl(var(--primary))" fontSize={12} />
              </ReferenceLine>

            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
