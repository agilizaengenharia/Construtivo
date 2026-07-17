'use client';

import { useMemo, useState } from "react";
import {
    ColumnDef,
    SortingState,
    VisibilityState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
    ColumnOrder,
    FilterFn,
} from '@tanstack/react-table';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Loader2, Filter, MoreHorizontal, ChevronDown, ChevronsUpDown, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import type { Obra, Transacao, Pessoa, Categoria, FormaDePagamento } from "@/lib/types";
import { useCollection, useFirestore } from "@/firebase";
import { collection, query, doc, writeBatch } from "firebase/firestore";
import { EditTransactionDialog } from "@/components/financials/edit-transaction-dialog";
import { useToast } from "@/hooks/use-toast";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import { parseDateString } from '@/lib/utils';
import { NewTransactionButton } from "@/components/financials/new-transaction-button";

const safeFormatDate = (dateValue: any): string => {
    if (!dateValue) return 'N/A';
    const date = parseDateString(dateValue);
    if (!date || isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};

export default function ExtratoPage() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // State for filters
    const [globalFilter, setGlobalFilter] = useState('');
    const [columnFilters, setColumnFilters] = useState<{ id: string, value: unknown }[]>([]);

    // State for table
    const [sorting, setSorting] = useState<SortingState>([{ id: 'paymentDate', desc: true }]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ conta: false });
    const [itemToEditId, setItemToEditId] = useState<string | null>(null);

    // Data fetching
    const { data: transactions, isLoading: areTransactionsLoading } = useCollection<Transacao>(collection(firestore, 'db_transactions'));
    const { data: obras, isLoading: areObrasLoading } = useCollection<Obra>(collection(firestore, 'db_obras'));
    const { data: pessoas, isLoading: arePessoasLoading } = useCollection<Pessoa>(collection(firestore, 'db_pessoas'));
    const { data: categorias, isLoading: areCategoriasLoading } = useCollection<Categoria>(collection(firestore, 'db_categorias'));
    
    const obrasMap = useMemo(() => new Map(obras?.map(o => [o.id, o.name])), [obras]);
    const pessoasMap = useMemo(() => new Map(pessoas?.map(p => [p.id, p.name])), [pessoas]);
    const categoriasMap = useMemo(() => new Map(categorias?.map(c => [c.id, c.name])), [categorias]);

    const handleClearFilters = () => {
        setGlobalFilter('');
        setColumnFilters([]);
    };
    
    const data = useMemo(() => transactions || [], [transactions]);

    const columns: ColumnDef<Transacao>[] = useMemo(() => [
        {
            id: 'type',
            header: 'Tipo',
            cell: ({ row }) => {
                const isRevenue = String(row.original.type).toLowerCase() === 'revenue';
                return (
                    <div className={`flex items-center gap-2 font-medium ${isRevenue ? 'text-green-600' : 'text-red-500'}`}>
                        {isRevenue ? <ArrowUpCircle className="h-4 w-4" /> : <ArrowDownCircle className="h-4 w-4" />}
                        <span className="hidden sm:inline">{isRevenue ? 'Receita' : 'Despesa'}</span>
                    </div>
                );
            }
        },
        { 
            accessorKey: 'description', 
            header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Descrição<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), 
            cell: ({ row }) => <div className="font-medium">{row.original.description ?? 'N/A'}</div> 
        },
        {
          id: 'fornecedor_cliente',
          header: 'Fornecedor/Cliente',
          accessorFn: (row) => {
            const type = String(row.type).toLowerCase();
            let contactId: string | undefined;
            let contactName: string | undefined;

            if (type === 'revenue') {
              contactId = row.clientId;
              contactName = row.clientName;
            } else {
              contactId = row.supplierId;
              contactName = row.supplierName;
            }
            
            if (!contactId && row.fornecedor_cliente) {
                const isIdInLegacyField = pessoas?.some(p => p.id === row.fornecedor_cliente);
                if (isIdInLegacyField) {
                    contactId = row.fornecedor_cliente;
                } else {
                    const matchingPessoa = pessoas?.find(p => p.name === row.fornecedor_cliente);
                    if (matchingPessoa) {
                        contactId = matchingPessoa.id;
                    }
                }
            }
            
            return contactName ?? pessoasMap.get(contactId ?? '');
          },
           cell: ({ row }) => row.getValue('fornecedor_cliente') as string || 'N/A',
        },
        {
            accessorKey: 'paymentDate',
            header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Data Liquidação<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
            cell: ({ row }) => safeFormatDate(row.original.paymentDate ?? row.original.date),
            filterFn: 'dateRange',
        },
        { id: 'category', header: 'Categoria', accessorFn: row => categoriasMap.get(row.categoryId ?? row.category ?? ''), cell: ({row}) => <Badge variant="outline">{row.getValue('category') as string ?? 'N/A'}</Badge> },
        { accessorKey: 'status', header: 'Status', cell: ({ row }) => <Badge variant={String(row.original.status).toLowerCase() === 'paid' ? 'secondary' : 'outline'}>{String(row.original.status).toLowerCase() === 'paid' ? 'Liquidado' : 'Pendente'}</Badge> },
        { 
            accessorKey: 'amount', 
            header: () => <div className="text-right">Valor Liquidado</div>,
            cell: ({ row }) => {
                const type = String(row.original.type).toLowerCase();
                const amount = String(row.original.status).toLowerCase() === 'paid' 
                    ? (row.original.paidValue ?? row.original.paidAmount ?? row.original.value ?? row.original.amount ?? 0)
                    : 0;
                const isRevenue = type === 'revenue';
                return (
                    <div className={`text-right font-medium ${isRevenue ? 'text-green-600' : 'text-red-500'}`}>
                        {amount !== 0 ? (isRevenue ? '+' : '-') : ''} {amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </div>
                )
            }
        },
        {
            id: 'actions',
            cell: ({ row }) => (
                <div className="text-center">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><span className="sr-only">Abrir menu</span><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Ações</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={(e) => { e.stopPropagation(); setItemToEditId(row.original.id); }}>Editar Lançamento</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ], [pessoasMap, categoriasMap, pessoas]);

    const [columnOrder, setColumnOrder] = useState<ColumnOrder>(() => columns.map(column => (column as any).accessorKey ?? column.id));

    const table = useReactTable({
        data,
        columns,
        state: { sorting, columnVisibility, globalFilter, columnOrder, columnFilters },
        onSortingChange: setSorting,
        onColumnVisibilityChange: setColumnVisibility,
        onColumnOrderChange: setColumnOrder,
        onGlobalFilterChange: setGlobalFilter,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        filterFns: {
            dateRange: (row, columnId, value) => {
                const [startDate, endDate] = value as [string, string];
                const date = parseDateString(row.original.paymentDate ?? row.original.date);
                if (!date) return false;
                if (startDate && date < new Date(startDate.replace(/-/g, '/'))) return false;
                if (endDate && date > new Date(endDate.replace(/-/g, '/'))) return false;
                return true;
            }
        }
    });

    const { totalReceitasPagas, totalDespesasPagas, saldoDoPeriodo } = useMemo(() => {
        let receitas = 0;
        let despesas = 0;
        table.getFilteredRowModel().rows.forEach(({ original: t }) => {
            if (String(t.status).toLowerCase() === 'paid') {
                const amount = t.paidValue ?? t.paidAmount ?? t.value ?? t.amount ?? 0;
                if (String(t.type).toLowerCase() === 'revenue') {
                    receitas += amount;
                } else {
                    despesas += amount;
                }
            }
        });
        return { totalReceitasPagas: receitas, totalDespesasPagas: despesas, saldoDoPeriodo: receitas - despesas };
    }, [table.getFilteredRowModel().rows]);
    
    const isLoading = areTransactionsLoading || areObrasLoading || arePessoasLoading || areCategoriasLoading;

    if (isLoading) {
        return <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
    }

    return (
        <>
            <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold font-headline">Extrato Financeiro</h1>
                        <p className="text-muted-foreground">Visualize todas as transações da sua empresa.</p>
                    </div>
                    <NewTransactionButton />
                </div>

                <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2"><Filter className="h-5 w-5" /> Filtros</CardTitle>
                        <Button variant="ghost" onClick={handleClearFilters}>Limpar Filtros</Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="search">Busca Rápida</Label>
                                <Input id="search" placeholder="Descrição, fornecedor, cliente..." value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="startDate">Data Início (Liquidação)</Label>
                                <Input id="startDate" type="date" value={(columnFilters.find(f => f.id === 'paymentDate') as any)?.value?.[0] ?? ''} onChange={e => table.getColumn('paymentDate')?.setFilterValue((old: any) => [e.target.value, old?.[1]])} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="endDate">Data Fim (Liquidação)</Label>
                                <Input id="endDate" type="date" value={(columnFilters.find(f => f.id === 'paymentDate') as any)?.value?.[1] ?? ''} onChange={e => table.getColumn('paymentDate')?.setFilterValue((old: any) => [old?.[0], e.target.value])} />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-end">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild><Button variant="outline">Exibir <ChevronDown className="ml-2 h-4 w-4" /></Button></DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Alternar colunas</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (
                                        <DropdownMenuCheckboxItem key={column.id} className="capitalize" checked={column.getIsVisible()} onCheckedChange={(value) => column.toggleVisibility(!!value)}>
                                            {column.id}
                                        </DropdownMenuCheckboxItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="border rounded-lg">
                            <Table>
                                <TableHeader>
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TableRow key={headerGroup.id}>
                                            {headerGroup.headers.map((header) => (<TableHead key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>))}
                                        </TableRow>
                                    ))}
                                </TableHeader>
                                <TableBody>
                                    {table.getRowModel().rows?.length ? (
                                        table.getRowModel().rows.map((row) => (
                                            <TableRow
                                                key={row.id}
                                                data-state={row.getIsSelected() && 'selected'}
                                                onClick={() => setItemToEditId(row.original.id)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        setItemToEditId(row.original.id)
                                                    }
                                                }}
                                                tabIndex={0}
                                                className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-sm"
                                            >
                                                {row.getVisibleCells().map((cell) => (<TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'actions') e.stopPropagation() }}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>))}
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow><TableCell colSpan={columns.length} className="h-24 text-center">Nenhuma transação encontrada.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="pt-4 flex items-center justify-between">
                            <DataTablePagination table={table} subject="transação" />
                        </div>
                    </CardContent>
                    <CardFooter className="justify-end gap-8 pt-4 border-t">
                         <div className="text-right">
                             <p className="text-sm text-muted-foreground">Total Receitas (Liquidadas)</p>
                             <p className="font-bold text-lg text-green-600">{totalReceitasPagas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                         </div>
                         <div className="text-right">
                             <p className="text-sm text-muted-foreground">Total Despesas (Pagas)</p>
                             <p className="font-bold text-lg text-red-500">{totalDespesasPagas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                         </div>
                         <div className="text-right">
                             <p className="text-sm text-muted-foreground">Saldo do Período</p>
                             <p className={`font-bold text-lg ${saldoDoPeriodo >= 0 ? 'text-primary' : 'text-destructive'}`}>{saldoDoPeriodo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                         </div>
                    </CardFooter>
                </Card>
            </div>
            {itemToEditId && (
                <EditTransactionDialog
                    key={itemToEditId}
                    transactionId={itemToEditId}
                    open={!!itemToEditId}
                    onOpenChange={(open) => !open && setItemToEditId(null)}
                />
            )}
        </>
    );
}
