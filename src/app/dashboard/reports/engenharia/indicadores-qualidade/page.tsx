'use client';
import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Filter, AlertTriangle, ShieldCheck, Clock, Recycle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCollection, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import { Obra } from "@/lib/types";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

// Mock data for demonstration purposes
const mockOcorrencias = [
  { id: 'OC1', obraName: 'Residencial Vista Verde', date: '2024-07-25', type: 'Não Conformidade', description: 'Infiltração na laje do 5º andar.', status: 'Aberta', severity: 'Alta' },
  { id: 'OC2', obraName: 'Edifício Corporativo Central', date: '2024-07-24', type: 'Retrabalho', description: 'Instalação incorreta do piso porcelanato na sala 301.', status: 'Resolvida', severity: 'Média' },
  { id: 'OC3', obraName: 'Residencial Vista Verde', date: '2024-07-22', type: 'Segurança', description: 'Ausência de corrimão na escada de serviço.', status: 'Em Análise', severity: 'Crítica' },
  { id: 'OC4', obraName: 'Edifício Corporativo Central', date: '2024-07-20', type: 'Observação', description: 'Acabamento da pintura com pequenas falhas.', status: 'Resolvida', severity: 'Baixa' },
  { id: 'OC5', obraName: 'Residencial Vista Verde', date: '2024-07-18', type: 'Não Conformidade', description: 'Espessura do reboco fora do especificado no projeto.', status: 'Aberta', severity: 'Alta' },
];

const chartData = [
  { name: "Não Conformidade", total: 12 },
  { name: "Retrabalho", total: 8 },
  { name: "Segurança", total: 5 },
  { name: "Observação", total: 15 },
];

const chartConfig = {
  total: {
    label: "Total",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

const severityVariantMap: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  'Crítica': 'destructive',
  'Alta': 'secondary',
  'Média': 'outline',
  'Baixa': 'default',
};

const statusVariantMap: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  'Aberta': 'destructive',
  'Em Análise': 'secondary',
  'Resolvida': 'default',
};


export default function IndicadoresQualidadePage() {
  const [selectedObraId, setSelectedObraId] = React.useState('all');
  const firestore = useFirestore();
  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Indicadores de Qualidade</h1>
        <p className="text-muted-foreground">
          Acompanhamento de não conformidades, bugs ou retrabalhos por período.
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
             <Select value={selectedObraId} onValueChange={setSelectedObraId} disabled={isLoadingObras}>
                <SelectTrigger>
                    <SelectValue placeholder="Filtrar por obra..." />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Visão Geral (Todas as Obras)</SelectItem>
                    {obrasData?.map(obra => (
                    <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total de Ocorrências</CardTitle>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">40</div>
                <p className="text-xs text-muted-foreground">no último mês</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Críticas (Abertas)</CardTitle>
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold text-destructive">5</div>
                <p className="text-xs text-muted-foreground">Requer atenção imediata</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Tempo Médio de Resolução</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">3.5 dias</div>
                <p className="text-xs text-muted-foreground">no último mês</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Índice de Retrabalho</CardTitle>
                <Recycle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">8%</div>
                <p className="text-xs text-muted-foreground">do total de atividades</p>
            </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
            <CardHeader>
                <CardTitle>Ocorrências por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
                 <ChartContainer config={chartConfig} className="h-80 w-full">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                        <CartesianGrid horizontal={false} />
                        <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tickMargin={10} width={110} />
                        <XAxis dataKey="total" type="number" hide />
                        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                        <Bar dataKey="total" fill="var(--color-total)" radius={4}>
                            {/* You could add labels here if desired */}
                        </Bar>
                    </BarChart>
                </ChartContainer>
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Últimas Ocorrências Registradas</CardTitle>
                <CardDescription>Lista das últimas ocorrências abertas ou em análise.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Descrição</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Gravidade</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {mockOcorrencias.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium max-w-[200px] truncate">{item.description}</TableCell>
                                    <TableCell>{item.type}</TableCell>
                                    <TableCell><Badge variant={statusVariantMap[item.status]}>{item.status}</Badge></TableCell>
                                    <TableCell><Badge variant={severityVariantMap[item.severity]}>{item.severity}</Badge></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
