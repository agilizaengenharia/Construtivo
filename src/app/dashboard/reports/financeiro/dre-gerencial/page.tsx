'use client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow, TableHead, TableHeader } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Lightbulb, Calendar as CalendarIcon, Filter } from "lucide-react";
import { DateRange } from "react-day-picker";
import { addDays, format } from "date-fns";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCollection, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import { Obra } from "@/lib/types";

const DreRow = ({ label, value, isTotal = false, isSub = false, level = 0 }: { label: string, value: string, isTotal?: boolean, isSub?: boolean, level?: number }) => (
    <TableRow className={cn(isTotal ? 'bg-muted/50 font-bold' : '', level === 0 && !isSub && 'font-semibold')}>
        <TableCell style={{ paddingLeft: `${1 + level * 1.5}rem` }}>
            {label}
        </TableCell>
        <TableCell className="text-right font-mono">{value}</TableCell>
    </TableRow>
);

export default function DreGerencialPage() {
  const [date, setDate] = React.useState<DateRange | undefined>({
    from: new Date(2024, 0, 1),
    to: addDays(new Date(2024, 0, 1), 365),
  });

  const firestore = useFirestore();
  const [selectedObraId, setSelectedObraId] = React.useState('all');
  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);


  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">DRE Gerencial</h1>
            <p className="text-muted-foreground">
                Demonstração do Resultado do Exercício: Receita Bruta - Impostos - Custos - Despesas = Lucro Líquido.
            </p>
        </div>
        
        <Alert>
          <Lightbulb className="h-4 w-4" />
          <AlertTitle>Relatório Agregado</AlertTitle>
          <AlertDescription>
            Este relatório demonstra a estrutura de um DRE. Para dados precisos e performáticos, é recomendada a implementação de uma rotina de backend (Cloud Functions) que agregue os valores das transações em tempo real.
          </AlertDescription>
        </Alert>

        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Filter className="h-5 w-5" /> Filtros
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col sm:flex-row gap-4">
                    <Popover>
                    <PopoverTrigger asChild>
                        <Button
                        id="date"
                        variant={"outline"}
                        className={cn(
                            "w-full sm:w-[300px] justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                        )}
                        >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date?.from ? (
                            date.to ? (
                            <>
                                {format(date.from, "LLL dd, y")} -{" "}
                                {format(date.to, "LLL dd, y")}
                            </>
                            ) : (
                            format(date.from, "LLL dd, y")
                            )
                        ) : (
                            <span>Selecione uma data</span>
                        )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={date?.from}
                        selected={date}
                        onSelect={setDate}
                        numberOfMonths={2}
                        />
                    </PopoverContent>
                    </Popover>
                    <Select value={selectedObraId} onValueChange={setSelectedObraId} disabled={isLoadingObras}>
                        <SelectTrigger className="w-full sm:w-[300px]">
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

        <Card>
            <CardHeader>
                <div>
                    <CardTitle>DRE (Demonstrativo de Resultados)</CardTitle>
                    <CardDescription>
                        Visão consolidada do resultado financeiro da empresa no período selecionado.
                    </CardDescription>
                </div>
            </CardHeader>
            <CardContent>
                <div className="rounded-lg border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Descrição</TableHead>
                                <TableHead className="text-right">Valor</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <DreRow label="Receita Operacional Bruta" value="R$ 150.000,00" />
                            <DreRow label="(-) Deduções e Impostos" value="R$ 18.000,00" isSub />
                            <DreRow label="(=) Receita Operacional Líquida" value="R$ 132.000,00" isTotal />
                            <DreRow label="(-) Custo dos Serviços Prestados (CSP)" value="R$ 70.000,00" isSub />
                            <DreRow label="(=) Lucro Bruto" value="R$ 62.000,00" isTotal />
                            <DreRow label="(-) Despesas Operacionais" value="" isSub />
                            <DreRow label="Despesas Administrativas" value="R$ 15.000,00" level={1} />
                            <DreRow label="Despesas com Vendas" value="R$ 5.000,00" level={1} />
                            <DreRow label="(=) Lucro Operacional (EBITDA)" value="R$ 42.000,00" isTotal />
                            <DreRow label="(-) Despesas Financeiras" value="R$ 2.000,00" isSub />
                            <DreRow label="(+) Receitas Financeiras" value="R$ 500,00" />
                            <DreRow label="(=) Lucro Antes do Imposto de Renda (LAIR)" value="R$ 40.500,00" isTotal />
                            <DreRow label="(-) Provisão para IR e CSLL" value="R$ 8.100,00" isSub />
                            <DreRow label="(=) Lucro Líquido do Exercício" value="R$ 32.400,00" isTotal />
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    </div>
  );
}
