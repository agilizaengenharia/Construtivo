'use client';
import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow, TableHead, TableHeader } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Lightbulb, Calendar as CalendarIcon, Filter } from "lucide-react";
import { DateRange } from "react-day-picker";
import { addDays, format, startOfMonth } from "date-fns";
import { ptBR } from 'date-fns/locale';
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCollection, useFirestore } from "@/firebase";
import { collection, query, where, limit } from "firebase/firestore";
import { Obra, Transacao, Categoria } from "@/lib/types";
import { Loader2, DollarSign, TrendingDown, TrendingUp } from "lucide-react";
import { parseDateString } from '@/lib/utils';

export default function MargemDeContribuicaoPage() {
  const firestore = useFirestore();

  const [date, setDate] = React.useState<DateRange | undefined>(undefined);
  const [obraId, setObraId] = React.useState<string>("all");

  React.useEffect(() => {
    setDate({
      from: startOfMonth(new Date()),
      to: new Date(),
    });
  }, []);


  const transactionsQuery = React.useMemo(() => {
    if (!date?.from) return null;
    return query(
        collection(firestore, 'db_transactions'),
        where('status', '==', 'paid'),
        where('paymentDate', '>=', date.from),
        // We can't filter by <= and another field, so we'll filter client-side
    );
  }, [firestore, date]);

  const { data: transactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);
  const { data: categorias, isLoading: isLoadingCategorias } = useCollection<Categoria>(React.useMemo(() => collection(firestore, 'db_categorias'), [firestore]));
  const { data: obras, isLoading: isLoadingObras } = useCollection<Obra>(React.useMemo(() => collection(firestore, 'db_obras'), [firestore]));

  const isLoading = isLoadingTransactions || isLoadingCategorias || isLoadingObras;

  const {
    totalReceitas,
    totalCustosVariaveis,
    margemDeContribuicao,
    dadosPorObra,
  } = React.useMemo(() => {
    if (!transactions || !categorias || !date?.to) {
      return { totalReceitas: 0, totalCustosVariaveis: 0, margemDeContribuicao: 0, dadosPorObra: [] };
    }

    const variableCategoryIds = new Set(
      categorias.filter(c => c.costType === 'variavel').map(c => c.id)
    );

    const filteredTransactions = transactions.filter(t => {
      const transactionDate = parseDateString(t.paymentDate);
      if (!transactionDate) return false;

      const isCorrectObra = obraId === 'all' || t.obraId === obraId || t.workId === obraId;
      const isBeforeEndDate = transactionDate <= date.to!;
      
      return isCorrectObra && isBeforeEndDate;
    });

    let totalReceitas = 0;
    let totalCustosVariaveis = 0;
    const porObra: { [key: string]: { obraName: string, receita: number, custoVariavel: number } } = {};

    filteredTransactions.forEach(t => {
      const type = t.type.toLowerCase();
      const amount = t.paidAmount || t.value || t.amount || 0;
      const obraIdForTransaction = t.obraId || t.workId;

      if (obraIdForTransaction) {
        if (!porObra[obraIdForTransaction]) {
            const obraName = obras?.find(o => o.id === obraIdForTransaction)?.name || 'Obra Desconhecida';
            porObra[obraIdForTransaction] = { obraName, receita: 0, custoVariavel: 0 };
        }
      }

      if (type === 'revenue') {
        totalReceitas += amount;
        if (obraIdForTransaction && porObra[obraIdForTransaction]) {
            porObra[obraIdForTransaction].receita += amount;
        }
      } else if (type === 'expense') {
        const categoryId = t.categoryId || t.category;
        if (categoryId && variableCategoryIds.has(categoryId)) {
          totalCustosVariaveis += amount;
           if (obraIdForTransaction && porObra[obraIdForTransaction]) {
            porObra[obraIdForTransaction].custoVariavel += amount;
          }
        }
      }
    });

    const dadosPorObra = Object.values(porObra).map(dados => ({
        ...dados,
        margem: dados.receita - dados.custoVariavel,
        margemPercent: dados.receita > 0 ? ((dados.receita - dados.custoVariavel) / dados.receita) * 100 : 0,
    })).sort((a,b) => b.margem - a.margem);

    return {
      totalReceitas,
      totalCustosVariaveis,
      margemDeContribuicao: totalReceitas - totalCustosVariaveis,
      dadosPorObra,
    };

  }, [transactions, categorias, obras, date, obraId]);

  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">Margem de Contribuição</h1>
            <p className="text-muted-foreground">
                Análise de quanto sobra da receita de vendas para pagar as despesas fixas após a dedução dos custos variáveis.
            </p>
        </div>

        <Card>
            <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <CardTitle>Filtros</CardTitle>
                    <div className="flex flex-col sm:flex-row gap-4">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button
                                id="date"
                                variant={"outline"}
                                className={cn(
                                "w-full md:w-[300px] justify-start text-left font-normal",
                                !date && "text-muted-foreground"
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
                                <span>Selecione uma data</span>
                                )}
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end">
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
                        <Select value={obraId} onValueChange={setObraId} disabled={isLoadingObras}>
                            <SelectTrigger className="w-full md:w-[300px]">
                                <SelectValue placeholder="Selecione uma obra..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todas as Obras</SelectItem>
                                {obras?.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </CardHeader>
        </Card>

        {isLoading ? (
            <div className="flex justify-center items-center h-48"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : (
        <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Receitas (Realizadas)</CardTitle>
                        <TrendingUp className="h-5 w-5 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{totalReceitas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Custos Variáveis</CardTitle>
                        <TrendingDown className="h-5 w-5 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-500">{totalCustosVariaveis.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Margem de Contribuição</CardTitle>
                        <DollarSign className="h-5 w-5 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-600">{margemDeContribuicao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Margem por Projeto</CardTitle>
                    <CardDescription>Análise da rentabilidade de cada projeto no período selecionado.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Obra/Projeto</TableHead>
                                    <TableHead className="text-right">Receita Total</TableHead>
                                    <TableHead className="text-right">Custos Variáveis</TableHead>
                                    <TableHead className="text-right">Margem de Contribuição</TableHead>
                                    <TableHead className="text-right">Margem (%)</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {dadosPorObra.length > 0 ? dadosPorObra.map(d => (
                                    <TableRow key={d.obraName}>
                                        <TableCell className="font-medium">{d.obraName}</TableCell>
                                        <TableCell className="text-right">{d.receita.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</TableCell>
                                        <TableCell className="text-right">{d.custoVariavel.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</TableCell>
                                        <TableCell className="text-right font-semibold">{d.margem.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</TableCell>
                                        <TableCell className="text-right">{d.margemPercent.toFixed(2)}%</TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">Nenhum dado para exibir no período selecionado.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </>
        )}
    </div>
  );
}
