'use client';
import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow, TableHead, TableHeader } from "@/components/ui/table";
import { Filter, Loader2, TrendingUp, TrendingDown, Percent, ChevronsUpDown, Calendar as CalendarIcon, Search, X, Info } from "lucide-react";
import { useCollection, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import { Obra, Transacao } from "@/lib/types";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  SortingState,
} from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';
import { cn, parseDateString } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface RoiData {
    obraId: string;
    obraName: string;
    receitaTotal: number;
    custoTotal: number;
    lucroLiquido: number;
    roi: number;
}

export default function RoiPorProjetoPage() {
    const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
    const [searchTerm, setSearchTerm] = React.useState('');
    const [date, setDate] = React.useState<DateRange | undefined>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date()),
    });
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const firestore = useFirestore();

    const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
    const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

    const transactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
    const { data: allTransactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);

    const obraOptions = React.useMemo(() => obrasData?.map(o => ({ value: o.id, label: o.name })) || [], [obrasData]);

    const roiData = React.useMemo<RoiData[]>(() => {
        if (!obrasData || !allTransactions) return [];

        const dataMap: { [key: string]: { obraName: string; receitaTotal: number; custoTotal: number; } } = {};

        obrasData.forEach(obra => {
            dataMap[obra.id] = {
                obraName: obra.name,
                receitaTotal: 0,
                custoTotal: 0,
            };
        });
        
        allTransactions.forEach(t => {
            const obraId = t.workId || t.obraId;
            const status = String(t.status || '').toLowerCase();
            
            if (obraId && dataMap[obraId] && status === 'paid') {
                if (date && (date.from || date.to)) {
                    const tDate = parseDateString(t.paymentDate || t.date || t.dueDate);
                    if (date.from && tDate && tDate < date.from) return;
                    if (date.to && tDate && tDate > date.to) return;
                    if (!tDate) return; 
                }

                const amount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
                const type = String(t.type || '').toLowerCase();

                if (type === 'revenue') {
                    dataMap[obraId].receitaTotal += amount;
                } else if (type === 'expense') {
                    dataMap[obraId].custoTotal += amount;
                }
            }
        });

        return Object.entries(dataMap)
            .map(([obraId, data]) => {
                const lucroLiquido = data.receitaTotal - data.custoTotal;
                const roi = data.custoTotal > 0 ? (lucroLiquido / data.custoTotal) * 100 : 0;
                return {
                    obraId,
                    obraName: data.obraName,
                    receitaTotal: data.receitaTotal,
                    custoTotal: data.custoTotal,
                    lucroLiquido,
                    roi,
                };
            });

    }, [obrasData, allTransactions, date]);
    
    const filteredRoiData = React.useMemo(() => {
        return roiData.filter(d => {
            const matchesObra = !selectedObraId || d.obraId === selectedObraId;
            const matchesSearch = !searchTerm || d.obraName.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesObra && matchesSearch;
        });
    }, [roiData, selectedObraId, searchTerm]);

    const { totalReceita, totalCusto, totalLucro } = React.useMemo(() => {
        const stats = filteredRoiData.reduce((acc, item) => {
            acc.receita += item.receitaTotal;
            acc.custo += item.custoTotal;
            acc.lucro += item.lucroLiquido;
            return acc;
        }, { receita: 0, custo: 0, lucro: 0 });

        return { totalReceita: stats.receita, totalCusto: stats.custo, totalLucro: stats.lucro };
    }, [filteredRoiData]);

    const overallRoi = totalCusto > 0 ? (totalLucro / totalCusto) * 100 : 0;

    const columns: ColumnDef<RoiData>[] = [
        {
            accessorKey: 'obraName',
            header: ({ column }) => <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Projeto<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>,
            cell: info => <div className="font-medium">{info.getValue<string>()}</div>,
        },
        {
            accessorKey: 'receitaTotal',
            header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Receita Total<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
            cell: info => <div className="text-right text-green-600 font-mono">{info.getValue<number>().toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
        },
        {
            accessorKey: 'custoTotal',
            header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Custo Total<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
            cell: info => <div className="text-right text-red-600 font-mono">{info.getValue<number>().toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
        },
        {
            accessorKey: 'lucroLiquido',
            header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Lucro Líquido<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
            cell: info => <div className="text-right font-bold font-mono">{info.getValue<number>().toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
        },
        {
            accessorKey: 'roi',
            header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>ROI (%)<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
            cell: info => {
                const roiValue = info.getValue<number>();
                const color = roiValue >= 0 ? 'text-green-600' : 'text-red-600';
                return <div className={`text-right font-bold ${color}`}>{roiValue.toFixed(2)}%</div>
            },
        },
    ];

    const table = useReactTable({
        data: filteredRoiData,
        columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
    });

    const isLoading = isLoadingObras || isLoadingTransactions;

    if (isLoading) {
      return (
        <div className="flex h-full w-full items-center justify-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      );
    }
  
    return (
    <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                <h1 className="text-3xl font-bold font-headline">ROI por Projeto</h1>
                <p className="text-muted-foreground">
                    Análise do Retorno Sobre o Investimento para cada centro de custo ou projeto.
                </p>
            </div>
            {!date && (
                <Badge variant="outline" className="w-fit bg-amber-50 text-amber-700 border-amber-200 gap-2 py-1.5 px-4">
                    <Info className="h-4 w-4" />
                    Período Indeterminado (Todo o Histórico)
                </Badge>
            )}
        </div>

        <Card>
            <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
                <Filter className="h-5 w-5 text-primary" /> Filtros de Análise
            </CardTitle>
            </CardHeader>
            <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                <div className="md:col-span-4 space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Período de Liquidação</Label>
                    <div className="flex items-center gap-2">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    id="date"
                                    variant={"outline"}
                                    className={cn(
                                        "w-full justify-start text-left font-normal",
                                        !date && "text-muted-foreground italic"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {date?.from ? (
                                        date.to ? (
                                            <>
                                                {format(date.from, "dd/MM/yy")} - {format(date.to, "dd/MM/yy")}
                                            </>
                                        ) : (
                                            format(date.from, "dd/MM/yy")
                                        )
                                    ) : (
                                        <span>Período Indeterminado</span>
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
                                    locale={ptBR}
                                />
                            </PopoverContent>
                        </Popover>
                        {date && (
                            <Button variant="ghost" size="icon" onClick={() => setDate(undefined)} title="Limpar filtro de data">
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>

                <div className="md:col-span-4 space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Busca por Termo</Label>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Nome do projeto..." 
                            className="pl-9"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="md:col-span-4 space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Projeto Específico</Label>
                    <div className="flex items-center gap-2">
                        <SearchableSelect
                            id="obra-filter-roi"
                            options={obraOptions}
                            value={selectedObraId}
                            onChange={setSelectedObraId}
                            placeholder="Todos os projetos"
                            className="flex-1"
                        />
                         {selectedObraId && (
                            <Button variant="ghost" size="icon" onClick={() => setSelectedObraId(undefined)}>
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>
            </div>
            </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Receita Bruta</CardTitle>
                    <TrendingUp className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-green-600 font-mono">{totalReceita.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    <p className="text-[10px] text-muted-foreground mt-1 uppercase font-semibold">Baseado em filtros</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Custo Total</CardTitle>
                    <TrendingDown className="h-4 w-4 text-red-600" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-red-600 font-mono">{totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    <p className="text-[10px] text-muted-foreground mt-1 uppercase font-semibold">Baseado em filtros</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Resultado Líquido</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className={cn("text-2xl font-bold font-mono", totalLucro >= 0 ? "text-blue-600" : "text-destructive")}>
                        {totalLucro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1 uppercase font-semibold">Margem Bruta</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">ROI Médio</CardTitle>
                    <Percent className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className={`text-2xl font-bold ${overallRoi >= 0 ? 'text-green-600' : 'text-red-600'}`}>{overallRoi.toFixed(2)}%</div>
                    <p className="text-[10px] text-muted-foreground mt-1 uppercase font-semibold">Eficiência do Capital</p>
                </CardContent>
            </Card>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Análise de Rentabilidade por Projeto</CardTitle>
                <CardDescription>Detalhamento financeiro dos projetos {date?.from ? `entre ${format(date.from, 'dd/MM/yy')} e ${date.to ? format(date.to, 'dd/MM/yy') : 'hoje'}` : 'em todo o período histórico'}.</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="rounded-md border">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            {table.getHeaderGroups().map(headerGroup => (
                                <TableRow key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <TableHead key={header.id}>
                                            {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {table.getRowModel().rows.length > 0 ? (
                                table.getRowModel().rows.map(row => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map(cell => (
                                            <TableCell key={cell.id}>
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground italic">Nenhum dado encontrado para os filtros aplicados.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    </div>
  );
}
