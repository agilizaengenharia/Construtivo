'use client';

import { useMemo, useState } from "react";
import Link from "next/link";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Loader2, Plus, Filter, MoreHorizontal, ChevronDown, ChevronsUpDown, Trash2, CheckCircle2 } from "lucide-react";
import type { Obra, Transacao, Pessoa, Categoria, FormaDePagamento } from "@/lib/types";
import { useCollection, useFirestore } from "@/firebase";
import { collection, query, where, doc, writeBatch } from "firebase/firestore";
import { AddTransactionDialog } from "@/components/financials/add-transaction-dialog";
import { EditTransactionDialog } from "@/components/financials/edit-transaction-dialog";
import { SettlementDialog } from '@/components/financials/settlement-dialog';
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import { parseDateString } from '@/lib/utils';
import { useCallback } from 'react';
import { SearchableSelect } from "@/components/ui/searchable-select";


const safeFormatDate = (dateValue: any): string => {
    if (!dateValue) return 'N/A';
    const date = parseDateString(dateValue);
    if (!date || isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};

export default function ContasAReceberPage() {
    const firestore = useFirestore();
    const { toast } = useToast();

    // State for filters
    const [globalFilter, setGlobalFilter] = useState('');
    const [columnFilters, setColumnFilters] = useState<{ id: string, value: unknown }[]>([]);

    // State for table
    const [sorting, setSorting] = useState<SortingState>([{ id: 'dueDate', desc: true }]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
        obs: false,
        centroDeCusto: false,
        conta: false,
    });
    const [rowSelection, setRowSelection] = useState({});
    const [itemToDelete, setItemToDelete] = useState<Transacao | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [itemToEditId, setItemToEditId] = useState<string | null>(null);
    const [itemToSettle, setItemToSettle] = useState<Transacao | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteAllDialogOpen, setIsDeleteAllDialogOpen] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');

    // Data fetching
    const revenuesQuery = useMemo(() => {
        return query(collection(firestore, "db_transactions"), where('type', 'in', ['revenue', 'REVENUE']));
    }, [firestore]);
    const { data: transactions, isLoading: areTransactionsLoading } = useCollection<Transacao>(revenuesQuery);

    const obrasQuery = useMemo(() => collection(firestore, "db_obras"), [firestore]);
    const { data: obras, isLoading: areObrasLoading } = useCollection<Obra>(obrasQuery);
    
    const pessoasQuery = useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
    const { data: pessoas, isLoading: arePessoasLoading } = useCollection<Pessoa>(pessoasQuery);
    
    const categoriasQuery = useMemo(() => collection(firestore, 'db_categorias'), [firestore]);
    const { data: categoriasData, isLoading: areCategoriasLoading } = useCollection<Categoria>(categoriasQuery);

    const formasPagamentoQuery = useMemo(() => collection(firestore, "db_formas"), [firestore]);
    const { data: formasPagamentoData, isLoading: areFormasLoading } = useCollection<FormaDePagamento>(formasPagamentoQuery);

    const obrasMap = useMemo(() => {
        if (!obras) return new Map();
        return new Map(obras.map(o => [o.id, o.name]));
    }, [obras]);

    const pessoasMap = useMemo(() => {
        if (!pessoas) return new Map();
        return new Map(pessoas.map((p) => [p.id, p.name]));
    }, [pessoas]);
    
    const categoriasMap = useMemo(() => {
        if (!categoriasData) return new Map<string, Categoria>();
        return new Map(categoriasData.map(c => [c.id, c]));
    }, [categoriasData]);
    
    const getCategoryNameForTransaction = useCallback((transaction?: Transacao): string | undefined => {
      if (!transaction) return undefined;

      // 1. Modern way: categoryId field
      if (transaction.categoryId) {
          return categoriasMap.get(transaction.categoryId)?.name;
      }

      // 2. Legacy way: category field might hold an ID or Name
      if (transaction.category) {
          const catById = categoriasMap.get(transaction.category);
          if (catById) return catById.name;

          const catByName = categoriasData?.find(c => c.name.toLowerCase() === transaction.category?.toLowerCase());
          if (catByName) return catByName.name;
      }
      
      return transaction.categoryName || transaction.category;
    }, [categoriasData, categoriasMap]);

    const categoryOptions = useMemo(() => {
      if (!categoriasData) return [];
      return categoriasData
          .filter(c => {
              const typeLower = String(c.type).toLowerCase();
              return typeLower === 'receita' || typeLower === 'revenue' || !c.type;
          })
          .map(c => ({ value: c.name, label: c.name }));
    }, [categoriasData]);


    const handleClearFilters = () => {
        setGlobalFilter('');
        setColumnFilters([]);
    }

    const getItemsToDelete = () => {
        if (itemToDelete) return [itemToDelete];
        const selectedRows = table.getFilteredSelectedRowModel().rows;
        return selectedRows.map(row => row.original);
    }
    
    const handleDelete = async () => {
        if (!firestore) return;
        const items = getItemsToDelete();
        if (items.length === 0) {
            toast({ title: "Nenhuma receita selecionada", description: "Selecione as receitas que deseja excluir." });
            return;
        }

        setIsDeleting(true);
        try {
            const chunks: Transacao[][] = [];
            for (let i = 0; i < items.length; i += 500) {
                chunks.push(items.slice(i, i + 500));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(item => {
                    const docRef = doc(firestore, 'db_transactions', item.id);
                    batch.delete(docRef);
                });
                await batch.commit();
            }
            
            toast({
                title: 'Sucesso!',
                description: `${items.length} receita(s) foram removidas.`,
            });
            table.resetRowSelection();
        } catch (error: any) {
            console.error("Erro ao excluir receitas:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover as receitas.' });
        } finally {
            setIsDeleting(false);
            setItemToDelete(null);
            setIsDeleteDialogOpen(false);
        }
    };

    const handleDeleteAll = async () => {
        if (!firestore) return;

        if (passwordInput !== 'Agiliza2026$') {
            toast({
                variant: "destructive",
                title: "Senha incorreta",
                description: "A exclusão não foi realizada.",
            });
            return;
        }

        if (!transactions || transactions.length === 0) {
            toast({ title: "Nenhuma receita para excluir", description: "Não há receitas cadastradas." });
            setIsDeleteAllDialogOpen(false);
            setPasswordInput('');
            return;
        }

        setIsDeleting(true);
        setIsDeleteAllDialogOpen(false);
        try {
            const chunks: Transacao[][] = [];
            for (let i = 0; i < transactions.length; i += 500) {
                chunks.push(transactions.slice(i, i + 500));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(item => {
                    const docRef = doc(firestore, 'db_transactions', item.id);
                    batch.delete(docRef);
                });
                await batch.commit();
            }
            
            toast({
                title: 'Sucesso!',
                description: `Todas as ${transactions.length} receitas foram removidas.`,
            });
            table.resetRowSelection();
        } catch (error: any) {
            console.error("Erro ao excluir todas as receitas:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover todas as receitas.' });
        } finally {
            setIsDeleting(false);
            setPasswordInput('');
        }
    };

    const data = useMemo(() => transactions || [], [transactions]);

    const columns: ColumnDef<Transacao>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'description',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Descrição
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div
            className="font-medium max-w-[200px] truncate pl-2 cursor-pointer"
        >
          {row.original.description ?? 'N/A'}
        </div>
      ),
    },
    {
      id: 'cliente',
      accessorFn: (row) => {
        const cliente = row.clientName ?? pessoasMap.get(row.clientId ?? row.fornecedor_cliente ?? '');
        return cliente || 'N/A';
      },
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Cliente
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: info => info.getValue(),
    },
    {
      accessorKey: 'dueDate',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Vencimento
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => safeFormatDate(row.original.date ?? row.original.dueDate),
      filterFn: (row, columnId, value) => {
        const [startDate, endDate] = value as [string, string];
        const date = parseDateString(row.original.date ?? row.original.dueDate);
        if (!date) return false;
        if (startDate && date < new Date(startDate.replace(/-/g, '/'))) return false;
        if (endDate && date > new Date(endDate.replace(/-/g, '/'))) return false;
        return true;
      }
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = String(row.original.status || '').toLowerCase();
        return <Badge variant={status === 'paid' ? 'secondary' : 'outline'}>{status === 'paid' ? 'Recebido' : 'Pendente'}</Badge>
      },
      filterFn: (row, columnId, value) => {
        if (!value || value === 'all') return true;
        return String(row.original.status).toLowerCase() === value;
      }
    },
    {
      accessorKey: 'amount',
      header: ({ column }) => (
        <div className="text-right">
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Valor
            <ChevronsUpDown className="ml-2 h-4 w-4" />
          </Button>
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium">
          {(row.original.value ?? row.original.amount ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
        </div>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const isPaid = String(row.original.status || '').toLowerCase() === 'paid';
        return (
          <div className="flex items-center justify-end gap-2">
            {!isPaid && (
              <Button 
                variant="outline" 
                size="sm" 
                className="h-8 border-green-200 text-green-600 hover:bg-green-50"
                onClick={(e) => { e.stopPropagation(); setItemToSettle(row.original); }}
              >
                Receber
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Ações</DropdownMenuLabel>
                <DropdownMenuItem onSelect={(e) => { e.stopPropagation(); setItemToEditId(row.original.id); }}>Editar</DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href={`/dashboard/obras/${row.original.workId ?? row.original.obraId}`}>Ver Obra</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                    className="text-red-500"
                    onSelect={(e) => { e.stopPropagation(); setItemToDelete(row.original); setIsDeleteDialogOpen(true); }}
                >
                    Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    },
  ];

  const [columnOrder, setColumnOrder] = useState<ColumnOrder>(
    () => columns.map(column => column.id ?? (column as any).accessorKey)
  );

  const globalFilterFn: FilterFn<Transacao> = (row, columnId, value) => {
    const searchTerm = String(value).toLowerCase();

    const translatedStatus = (status: string | undefined) => {
        const s = String(status || '').toLowerCase();
        if (s === 'paid') return 'recebido';
        if (s === 'pending') return 'pendente';
        return s;
    }
    
    const rowValues = [
      row.original.description,
      pessoasMap.get(row.original.clientId ?? row.original.fornecedor_cliente ?? ''),
      obrasMap.get(row.original.workId ?? row.original.obraId ?? ''),
      getCategoryNameForTransaction(row.original),
      translatedStatus(row.original.status),
    ];

    return rowValues.some(val => val && String(val).toLowerCase().includes(searchTerm));
  };

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onColumnOrderChange: setColumnOrder,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    globalFilterFn,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnOrder,
      globalFilter,
      columnFilters
    },
  });

  const handleEditOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setItemToEditId(null);
    }
  }, []);


    // Stats calculation
    const { totalLancamentos, totalRecebido, totalPendente } = useMemo(() => {
        const rows = table.getFilteredRowModel().rows;
        const stats = {
            totalLancamentos: rows.length,
            totalRecebido: 0,
            totalPendente: 0,
        };
        for (const row of rows) {
            const t = row.original;
            const status = String(t.status || '').toLowerCase();
            const amount = t.value ?? t.amount ?? 0;
            const paidAmount = t.paidValue ?? t.paidAmount ?? amount;

            if (status === 'paid') {
                stats.totalRecebido += paidAmount;
            } else {
                stats.totalPendente += amount;
            }
        }
        return stats;
    }, [table.getFilteredRowModel().rows]);

    if (areTransactionsLoading || areObrasLoading || arePessoasLoading || areCategoriasLoading || areFormasLoading) {
        return (
            <div className="flex h-full w-full items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <>
        <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold font-headline">Contas a Receber</h1>
                    <p className="text-muted-foreground">Gerencie todas as suas receitas pendentes e recebidas.</p>
                </div>
                <div className="flex items-center gap-2">
                     <AddTransactionDialog type="revenue" trigger={
                        <Button><Plus className="mr-2 h-4 w-4" /> Adicionar Receita</Button>
                    } />
                    <Button variant="destructive" onClick={() => setIsDeleteAllDialogOpen(true)} disabled={isDeleting}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir Tudo
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Lançamentos no Período</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalLancamentos}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Recebido (no período)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalRecebido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">A Receber (Pendente)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{totalPendente.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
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
                            <Input id="search" placeholder="Descrição, cliente, obra, categoria, status..." value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="status">Situação</Label>
                            <Select value={(table.getColumn('status')?.getFilterValue() as string) ?? 'all'} onValueChange={(value) => table.getColumn('status')?.setFilterValue(value === 'all' ? null : value)}>
                                <SelectTrigger id="status">
                                    <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas</SelectItem>
                                    <SelectItem value="pending">Pendente</SelectItem>
                                    <SelectItem value="paid">Recebido</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="category-filter-receber">Categoria</Label>
                          <SearchableSelect
                            id="category-filter-receber"
                            options={categoryOptions}
                            value={table.getColumn('category')?.getFilterValue() as string}
                            onChange={(value) => table.getColumn('category')?.setFilterValue(value || null)}
                            placeholder="Filtrar por categoria..."
                          />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="startDate">Vencimento (De)</Label>
                            <Input id="startDate" type="date" value={((table.getColumn('dueDate')?.getFilterValue() as any)?.[0] as string) ?? ''} onChange={e => table.getColumn('dueDate')?.setFilterValue((old: [string, string]) => [e.target.value, old?.[1]])}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="endDate">Vencimento (Até)</Label>
                            <Input id="endDate" type="date" value={((table.getColumn('dueDate')?.getFilterValue() as any)?.[1] as string) ?? ''} onChange={e => table.getColumn('dueDate')?.setFilterValue((old: [string, string]) => [old?.[0], e.target.value])} />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle>Lançamentos</CardTitle>
                        <div className="flex items-center gap-2">
                             {table.getFilteredSelectedRowModel().rows.length > 0 && (
                                <div className="flex items-center gap-2">
                                    <Button variant="destructive" size="sm" onClick={() => setIsDeleteDialogOpen(true)} disabled={isDeleting}>
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Excluir ({table.getFilteredSelectedRowModel().rows.length})
                                    </Button>
                                </div>
                            )}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" className="ml-auto">
                                    Colunas <ChevronDown className="ml-2 h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Exibir/Ocultar Colunas</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {table
                                    .getAllColumns()
                                    .filter((column) => column.getCanHide())
                                    .map((column) => {
                                        return (
                                        <DropdownMenuCheckboxItem
                                            key={column.id}
                                            className="capitalize"
                                            checked={column.getIsVisible()}
                                            onCheckedChange={(value) =>
                                            column.toggleVisibility(!!value)
                                            }
                                        >
                                            {column.id}
                                        </DropdownMenuCheckboxItem>
                                        )
                                    })}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                     <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                {table.getHeaderGroups().map((headerGroup) => (
                                <TableRow key={headerGroup.id}>
                                    {headerGroup.headers.map((header) => (
                                    <TableHead
                                        key={header.id}
                                        style={{ cursor: 'move' }}
                                        draggable={!header.isPlaceholder}
                                        onDragStart={(e) => {
                                            e.dataTransfer.setData('text/plain', header.id);
                                        }}
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            const draggedColumnId = e.dataTransfer.getData('text/plain');
                                            const targetColumnId = header.id;
                                            
                                            if (draggedColumnId) {
                                                const newColumnOrder = [...columnOrder];
                                                const sourceIndex = newColumnOrder.indexOf(draggedColumnId);
                                                const destIndex = newColumnOrder.indexOf(targetColumnId);
                                                if (sourceIndex > -1 && destIndex > -1) {
                                                const [removed] = newColumnOrder.splice(sourceIndex, 1);
                                                newColumnOrder.splice(destIndex, 0, removed);
                                                setColumnOrder(newColumnOrder);
                                                }
                                            }
                                        }}
                                    >
                                        {header.isPlaceholder
                                        ? null
                                        : flexRender(header.column.columnDef.header, header.getContext())}
                                    </TableHead>
                                    ))}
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
                                        {row.getVisibleCells().map((cell) => (
                                            <TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'actions') e.stopPropagation() }}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </TableCell>
                                        ))}
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={columns.length} className="h-24 text-center">Nenhuma conta a receber encontrada.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="pt-4">
                        <DataTablePagination table={table} subject="receita" />
                    </div>
                </CardContent>
            </Card>
        </div>
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={(open) => { if (!open) { setItemToDelete(null); setIsDeleteDialogOpen(false); }}}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta ação não pode ser desfeita. Isso excluirá permanentemente a(s) receita(s) selecionada(s).
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={handleDelete}
                        disabled={isDeleting}
                        className="bg-destructive hover:bg-destructive/90"
                    >
                        {isDeleting ? 'Excluindo...' : 'Sim, excluir'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
         {itemToEditId && (
            <EditTransactionDialog 
                key={itemToEditId}
                transactionId={itemToEditId}
                open={!!itemToEditId}
                onOpenChange={handleEditOpenChange}
            />
        )}
        {itemToSettle && (
          <SettlementDialog 
            transaction={itemToSettle}
            open={!!itemToSettle}
            onOpenChange={(open) => !open && setItemToSettle(null)}
          />
        )}
        <AlertDialog open={isDeleteAllDialogOpen} onOpenChange={(open) => {setIsDeleteAllDialogOpen(open); if(!open) setPasswordInput('')}}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Você tem certeza absoluta?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta ação não pode ser desfeita. Isso excluirá permanentemente TODAS as {transactions?.length || 0} contas a receber. Para confirmar, digite a senha de segurança.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                 <div className="space-y-2">
                    <Label htmlFor="delete-password">Senha de Segurança</Label>
                    <Input
                        id="delete-password"
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Digite a senha para confirmar"
                    />
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={handleDeleteAll}
                        disabled={isDeleting || passwordInput !== 'Agiliza2026$'}
                        className="bg-destructive hover:bg-destructive/90"
                    >
                        {isDeleting ? 'Excluindo...' : 'Sim, excluir tudo'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        </>
    );
}
