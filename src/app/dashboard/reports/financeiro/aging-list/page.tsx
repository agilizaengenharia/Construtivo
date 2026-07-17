'use client';

import * as React from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import { differenceInDays, format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, TrendingDown, TrendingUp, Filter } from 'lucide-react';
import type { Transacao, Obra, Pessoa } from '@/lib/types';
import { parseDateString } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  SortingState,
} from '@tanstack/react-table';
import { ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';

interface Bucket {
  vencidas: number;
  '0-30': number;
  '31-60': number;
  '61-90': number;
  '90+': number;
}

const initialBucket: Bucket = {
  vencidas: 0,
  '0-30': 0,
  '31-60': 0,
  '61-90': 0,
  '90+': 0,
};

const bucketLabels: Record<keyof Bucket, string> = {
  vencidas: 'Vencidas',
  '0-30': 'Vence em 0-30 dias',
  '31-60': 'Vence em 31-60 dias',
  '61-90': 'Vence em 61-90 dias',
  '90+': 'Vence em +90 dias',
};

function AgingListCard({ title, icon: Icon, bucket, colorClass }: { title: string, icon: React.ElementType, bucket: Bucket, colorClass: string }) {
  const total = Object.values(bucket).reduce((sum, value) => sum + value, 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
        <Icon className={`h-5 w-5 ${colorClass}`} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className={`text-2xl font-bold ${colorClass}`}>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
        <div className="space-y-2 text-sm">
          {Object.entries(bucket).map(([key, value]) => (
            <div key={key} className="flex justify-between">
              <span className="text-muted-foreground">{bucketLabels[key as keyof Bucket]}</span>
              <span className="font-medium">{value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const safeFormatDate = (dateValue: any): string => {
    if (!dateValue) return 'N/A';
    const date = parseDateString(dateValue);
    if (!date || isNaN(date.getTime())) return 'N/A';
    return format(date, 'dd/MM/yyyy');
};

export default function AgingListPage() {
  const firestore = useFirestore();
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [sortingReceber, setSortingReceber] = React.useState<SortingState>([]);
  const [sortingPagar, setSortingPagar] = React.useState<SortingState>([]);

  const transactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: allTransactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(transactionsQuery);

  const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

  const pessoasQuery = React.useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData, isLoading: isLoadingPessoas } = useCollection<Pessoa>(pessoasQuery);

  const obraOptions = React.useMemo(() => obrasData?.map(o => ({ value: o.id, label: o.name })) || [], [obrasData]);

  const pessoasMap = React.useMemo(() => {
    if (!pessoasData) return new Map();
    return new Map(pessoasData.map(p => [p.id, p.name]));
  }, [pessoasData]);

  const filteredTransactions = React.useMemo(() => {
    if (!allTransactions) return [];
    if (!selectedObraId) return allTransactions;
    return allTransactions.filter(t => t.obraId === selectedObraId || t.workId === selectedObraId);
  }, [allTransactions, selectedObraId]);

  const { pagar, receber } = React.useMemo(() => {
    const pagarBucket = { ...initialBucket };
    const receberBucket = { ...initialBucket };
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    filteredTransactions?.forEach(t => {
      const status = String(t.status || '').toLowerCase();
      if (status !== 'pending') return;

      const dueDate = parseDateString(t.date || t.dueDate);
      if (!dueDate) return;
      dueDate.setHours(0, 0, 0, 0);
      
      const daysDiff = differenceInDays(dueDate, today);
      const amount = t.value || t.amount || 0;
      const type = String(t.type).toLowerCase();

      let bucketKey: keyof Bucket;
      if (daysDiff < 0) bucketKey = 'vencidas';
      else if (daysDiff <= 30) bucketKey = '0-30';
      else if (daysDiff <= 60) bucketKey = '31-60';
      else if (daysDiff <= 90) bucketKey = '61-90';
      else bucketKey = '90+';

      if (type === 'expense') {
        pagarBucket[bucketKey] += amount;
      } else if (type === 'revenue') {
        receberBucket[bucketKey] += amount;
      }
    });

    return { pagar: pagarBucket, receber: receberBucket };
  }, [filteredTransactions]);

  const { pendingReceivables, pendingPayables } = React.useMemo(() => {
    const receivables: Transacao[] = [];
    const payables: Transacao[] = [];
    filteredTransactions?.forEach(t => {
      const status = String(t.status || '').toLowerCase();
      if (status === 'pending') {
        const type = String(t.type).toLowerCase();
        if (type === 'revenue') {
          receivables.push(t);
        } else if (type === 'expense') {
          payables.push(t);
        }
      }
    });
    return { pendingReceivables: receivables, pendingPayables: payables };
  }, [filteredTransactions]);
  
  const columnsReceber: ColumnDef<Transacao>[] = [
    { accessorKey: 'description', header: 'Descrição', cell: info => info.getValue() || 'N/A' },
    {
      id: 'cliente',
      header: 'Cliente',
      accessorFn: (row) => pessoasMap.get(row.clientId || row.fornecedor_cliente || '') || row.clientName || 'N/A',
    },
    { 
      accessorKey: 'dueDate', 
      header: ({ column }) => <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Vencimento<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>,
      cell: ({row}) => safeFormatDate(row.original.date ?? row.original.dueDate),
    },
    { 
      accessorKey: 'amount',
      header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Valor<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
      cell: ({row}) => <div className="text-right font-medium">{(row.original.value ?? row.original.amount ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
    },
  ];
  
  const columnsPagar: ColumnDef<Transacao>[] = [
    { accessorKey: 'description', header: 'Descrição', cell: info => info.getValue() || 'N/A' },
    {
      id: 'fornecedor',
      header: 'Fornecedor',
      accessorFn: (row) => pessoasMap.get(row.supplierId || row.fornecedor_cliente || '') || row.supplierName || 'N/A',
    },
    { 
      accessorKey: 'dueDate',
      header: ({ column }) => <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Vencimento<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>,
      cell: ({row}) => safeFormatDate(row.original.date ?? row.original.dueDate)
    },
    { 
      accessorKey: 'amount',
      header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Valor<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
      cell: ({row}) => <div className="text-right font-medium">{(row.original.value ?? row.original.amount ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
    },
  ];

  const tableReceber = useReactTable({
    data: pendingReceivables,
    columns: columnsReceber,
    state: { sorting: sortingReceber },
    onSortingChange: setSortingReceber,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  
  const tablePagar = useReactTable({
    data: pendingPayables,
    columns: columnsPagar,
    state: { sorting: sortingPagar },
    onSortingChange: setSortingPagar,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const isLoading = isLoadingTransactions || isLoadingObras || isLoadingPessoas;

  if (isLoading) {
    return <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-12 w-12 animate-spin" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline">Aging List (Contas a Pagar/Receber)</h1>
          <p className="text-muted-foreground">Visão temporal dos seus recebimentos e pagamentos pendentes.</p>
        </div>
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
                id="obra-filter-aging"
                options={obraOptions}
                value={selectedObraId}
                onChange={setSelectedObraId}
                placeholder="Filtrar por obra..."
            />
          </div>
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <AgingListCard title="Contas a Receber" icon={TrendingUp} bucket={receber} colorClass="text-green-600" />
        <AgingListCard title="Contas a Pagar" icon={TrendingDown} bucket={pagar} colorClass="text-red-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
            <CardHeader>
                <CardTitle>Detalhes de Contas a Receber</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            {tableReceber.getHeaderGroups().map(headerGroup => (
                                <TableRow key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <TableHead key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>
                                    ))}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {tableReceber.getRowModel().rows.length > 0 ? (
                                tableReceber.getRowModel().rows.map(row => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map(cell => (
                                            <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow><TableCell colSpan={columnsReceber.length} className="h-24 text-center">Nenhuma conta a receber pendente.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Detalhes de Contas a Pagar</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            {tablePagar.getHeaderGroups().map(headerGroup => (
                                <TableRow key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <TableHead key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>
                                    ))}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {tablePagar.getRowModel().rows.length > 0 ? (
                                tablePagar.getRowModel().rows.map(row => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map(cell => (
                                            <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow><TableCell colSpan={columnsPagar.length} className="h-24 text-center">Nenhuma conta a pagar pendente.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
      </div>

    </div>
  );
}
