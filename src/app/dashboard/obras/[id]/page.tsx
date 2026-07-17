'use client';

import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useDoc, useCollection, useFirestore } from '@/firebase';
import type { Obra, Transacao, Categoria, Pessoa, FormaDePagamento } from '@/lib/types';
import { doc, collection, query, where, writeBatch } from 'firebase/firestore';
import { Loader2, ChevronLeft, Plus, ChevronsUpDown, ChevronDown, Search, Trash2, MoreHorizontal, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AtividadesTab } from '@/components/obras/atividades-tab';
import { EquipeTab } from '@/components/obras/equipe-tab';
import { Input } from '@/components/ui/input';
import { AddTransactionDialog } from '@/components/financials/add-transaction-dialog';
import { EditTransactionDialog } from '@/components/financials/edit-transaction-dialog';
import { SettlementDialog } from '@/components/financials/settlement-dialog';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  SortingState,
  VisibilityState,
  ColumnOrder,
  FilterFn,
} from '@tanstack/react-table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { parseDateString, cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

const statusVariantMap: Record<Obra['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  ongoing: 'secondary',
  completed: 'default',
  planning: 'outline',
  'on-hold': 'destructive',
};

const statusTextMap: Record<Obra['status'], string> = {
  ongoing: 'Em Andamento',
  completed: 'Concluída',
  planning: 'Planejamento',
  'on-hold': 'Em Espera',
};

const safeFormatDate = (dateValue: any): string => {
    if (!dateValue) return 'N/A';
    const date = parseDateString(dateValue);
    if (!date || isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};


export default function ObraDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [sorting, setSorting] = useState<SortingState>([{ id: 'dueDate', desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [globalFilter, setGlobalFilter] = useState('');
  const [itemToEditId, setItemToEditId] = useState<string | null>(null);
  const [itemToSettle, setItemToSettle] = useState<Transacao | null>(null);
  const [rowSelection, setRowSelection] = useState({});
  const [itemsToDelete, setItemsToDelete] = useState<Transacao[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [progress, setProgress] = useState(0);


  const obraRef = useMemo(() => {
      if (!id) return null;
      return doc(firestore, 'db_obras', id);
  }, [firestore, id]);
  const { data: obra, isLoading: isObraLoading } = useDoc<Obra>(obraRef);

  useEffect(() => {
    if (obra?.startDate && obra?.endDate) {
        if (isNaN(new Date(obra.startDate).getTime()) || isNaN(new Date(obra.endDate).getTime())) {
            setProgress(0);
            return;
        }
        const start = new Date(obra.startDate).getTime();
        const end = new Date(obra.endDate).getTime();
        const now = new Date().getTime();

        if (now < start) {
            setProgress(0);
            return;
        };
        if (now > end) {
            setProgress(100);
            return;
        }

        const totalDuration = end - start;
        if (totalDuration <= 0) {
            setProgress(100);
            return;
        }
        
        const elapsedDuration = now - start;

        setProgress(Math.round((elapsedDuration / totalDuration) * 100));
    }
  }, [obra?.startDate, obra?.endDate]);


  const obraIdTransactionsQuery = useMemo(() => {
    if (!id) return null;
    return query(collection(firestore, 'db_transactions'), where('obraId', '==', id));
  }, [firestore, id]);

  const workIdTransactionsQuery = useMemo(() => {
    if (!id) return null;
    return query(collection(firestore, 'db_transactions'), where('workId', '==', id));
  }, [firestore, id]);
  
  const { data: obraIdTransactions, isLoading: isLoadingObraId } = useCollection<Transacao>(obraIdTransactionsQuery);
  const { data: workIdTransactions, isLoading: isLoadingWorkId } = useCollection<Transacao>(workIdTransactionsQuery);

  const areTransactionsLoading = isLoadingObraId || isLoadingWorkId;

  const transactions = useMemo(() => {
    const combined = new Map<string, Transacao>();
    (obraIdTransactions || []).forEach(t => combined.set(t.id, t));
    (workIdTransactions || []).forEach(t => combined.set(t.id, t));
    return Array.from(combined.values());
  }, [obraIdTransactions, workIdTransactions]);
  
  const categoriasQuery = useMemo(() => collection(firestore, 'db_categorias'), [firestore]);
  const { data: categoriasData, isLoading: areCategoriasLoading } = useCollection<Categoria>(categoriasQuery);

  const categoriasMap = useMemo(() => {
    if (!categoriasData) return new Map<string, Categoria>();
    return new Map(categoriasData.map(c => [c.id, c]));
  }, [categoriasData]);

  const pessoasQuery = useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData, isLoading: arePessoasLoading } = useCollection<Pessoa>(pessoasQuery);
  
  const pessoasMap = useMemo(() => {
    if (!pessoasData) return new Map();
    return new Map(pessoasData.map((p) => [p.id, p.name]));
  }, [pessoasData]);

  const formasPagamentoQuery = useMemo(() => collection(firestore, "db_formas"), [firestore]);
  const { data: formasPagamentoData, isLoading: areFormasLoading } = useCollection<FormaDePagamento>(formasPagamentoQuery);

  const { totalRevenue, totalExpense, pendingExpense, paidExpense, lucroPrevisto, saldo } = useMemo(() => {
    if (!transactions) return { totalRevenue: 0, totalExpense: 0, pendingExpense: 0, paidExpense: 0, lucroPrevisto: 0, saldo: 0 };
    
    let totalRevenue = 0;
    let totalExpense = 0;
    let pendingExpense = 0;
    let paidExpense = 0;

    transactions.forEach(t => {
      const type = String(t.type || '').toLowerCase();
      const status = String(t.status || '').toLowerCase();
      const amount = t.value ?? t.amount ?? 0;

      if (type === 'revenue') {
        totalRevenue += amount;
      } else if (type === 'expense') {
        totalExpense += amount;
        if (status === 'pending') {
          pendingExpense += amount;
        }
        if (status === 'paid') {
          const paidAmount = t.paidValue ?? t.paidAmount ?? amount;
          paidExpense += paidAmount;
        }
      }
    });

    const valorContrato = totalRevenue;
    const newLucroPrevisto = valorContrato - totalExpense;
    const newSaldo = valorContrato - paidExpense;

    return { totalRevenue, totalExpense, pendingExpense, paidExpense, lucroPrevisto: newLucroPrevisto, saldo: newSaldo };
  }, [transactions]);

  const handleDelete = async () => {
    if (!firestore || itemsToDelete.length === 0) return;

    setIsDeleting(true);
    try {
        const batch = writeBatch(firestore);
        itemsToDelete.forEach(item => {
            const docRef = doc(firestore, 'db_transactions', item.id);
            batch.delete(docRef);
        });
        await batch.commit();
        
        toast({
            title: 'Sucesso!',
            description: `${itemsToDelete.length} transação(ões) foram removidas.`,
        });
        table.resetRowSelection();
        setItemsToDelete([]);
        router.refresh();
    } catch (error: any) {
        console.error("Erro ao excluir transações:", error);
        toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover as transações.' });
    } finally {
        setIsDeleting(false);
    }
  };
  
  const columns: ColumnDef<Transacao>[] = [
     {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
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
    { accessorKey: 'description', header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Descrição<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), cell: ({ row }) => <div className="font-medium">{row.original.description ?? 'N/A'}</div> },
    { 
      id: 'fornecedor_cliente',
      header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Fornecedor / Cliente<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), 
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
            const isIdInLegacyField = pessoasData?.some(p => p.id === row.fornecedor_cliente);
            if (isIdInLegacyField) {
                contactId = row.fornecedor_cliente;
            } else {
                const matchingPessoa = pessoasData?.find(p => p.name === row.fornecedor_cliente);
                if (matchingPessoa) {
                    contactId = matchingPessoa.id;
                }
            }
        }
        
        return contactName ?? pessoasMap.get(contactId ?? '');
      },
      cell: ({ row }) => {
          const value = row.getValue('fornecedor_cliente') as string;
          return value ?? 'N/A';
      }
    },
    { accessorKey: 'type', header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Tipo<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), cell: ({ row }) => <Badge variant={String(row.original.type).toLowerCase() === 'revenue' ? 'secondary' : 'outline'}>{String(row.original.type).toLowerCase() === 'revenue' ? 'Receita' : 'Despesa'}</Badge> },
    { accessorKey: 'status', header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Status<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), cell: ({ row }) => <Badge variant={String(row.original.status).toLowerCase() === 'paid' ? 'secondary' : 'destructive'}>{String(row.original.status).toLowerCase() === 'paid' ? 'Pago' : 'Pendente'}</Badge> },
    { accessorKey: 'dueDate', header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Vencimento<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>), cell: ({ row }) => safeFormatDate(row.original.date ?? row.original.dueDate) },
    { accessorKey: 'paymentDate', header: 'Pagamento', cell: ({ row }) => safeFormatDate(row.original.paymentDate) },
    { 
      id: 'category',
      header: 'Categoria', 
      accessorFn: (row) => {
        const categoryId = row.categoryId ?? row.category;
        if (categoryId && categoriasMap.has(categoryId)) {
            return categoriasMap.get(categoryId)!.name;
        }
        return row.categoryName ?? row.category;
      },
      cell: ({ row }) => {
        const categoryValue = row.getValue('category') as string;
        return categoryValue ?? 'N/A'
      } 
    },
    { accessorKey: 'conta', header: 'Conta', cell: ({ row }) => row.original.accountName ?? row.original.conta ?? 'N/A' },
    {
        accessorKey: 'paidAmount',
        header: () => <div className="text-right">Valor Pago</div>,
        cell: ({ row }) => <div className="text-right font-medium">{(String(row.original.status).toLowerCase() === 'paid' ? (row.original.paidValue ?? row.original.paidAmount ?? row.original.value ?? row.original.amount ?? 0) : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
    },
    {
        accessorKey: 'amount',
        header: ({ column }) => <div className="text-right"><Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Valor<ChevronsUpDown className="ml-2 h-4 w-4" /></Button></div>,
        cell: ({ row }) => <div className={`text-right font-medium ${String(row.original.type).toLowerCase() === 'revenue' ? 'text-green-600' : 'text-red-500'}`}>{(row.original.value ?? row.original.amount ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
    },
    { accessorKey: 'obs', header: 'Observação', cell: ({ row }) => row.original.observation ?? row.original.obs ?? 'N/A' },
     {
      id: 'actions',
      cell: ({ row }) => {
        const isPaid = String(row.original.status || '').toLowerCase() === 'paid';
        const isRevenue = String(row.original.type || '').toLowerCase() === 'revenue';
        
        return (
          <div className="flex items-center justify-end gap-2">
            {!isPaid && (
              <Button 
                variant="outline" 
                size="sm" 
                className={cn(
                  "h-8 font-bold text-xs uppercase tracking-tight",
                  isRevenue 
                    ? "border-green-200 text-green-600 hover:bg-green-50" 
                    : "border-red-200 text-red-600 hover:bg-red-50"
                )}
                onClick={(e) => { e.stopPropagation(); setItemToSettle(row.original); }}
              >
                {isRevenue ? 'Receber' : 'Pagar'}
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
                <DropdownMenuItem onSelect={() => setItemToEditId(row.original.id)}>Editar</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    className="text-red-500"
                    onSelect={() => setItemsToDelete([row.original])}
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
    () => columns.map(column => (column as any).accessorKey ?? column.id)
);

const globalFilterFn: FilterFn<Transacao> = (row, columnId, filterValue) => {
    const searchTerm = String(filterValue).toLowerCase();
    
    const contactValue = row.getValue('fornecedor_cliente') as string;
    if (contactValue?.toLowerCase().includes(searchTerm)) {
        return true;
    }
    
    const categoryValue = row.getValue('category') as string;
    if (categoryValue?.toLowerCase().includes(searchTerm)) {
        return true;
    }
    
    const searchInValue = (value: any): boolean => {
      if (typeof value === 'string' || typeof value === 'number') {
        return String(value).toLowerCase().includes(searchTerm);
      }
      return false;
    };
    
    return searchInValue(row.original.description) ||
           searchInValue(row.original.observation) ||
           searchInValue(row.original.obs);
  };


const table = useReactTable({
    data: transactions || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: globalFilterFn,
    onRowSelectionChange: setRowSelection,
    state: { sorting, columnVisibility, columnOrder, globalFilter, rowSelection },
});

  if (isObraLoading || areTransactionsLoading || areCategoriasLoading || arePessoasLoading || areFormasLoading || !id) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Carregando detalhes da obra...</p>
      </div>
    );
  }

  if (!obra) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center">
        <p className="text-muted-foreground">Obra não encontrada.</p>
        <Button variant="outline" asChild className="mt-4">
          <Link href="/dashboard/obras">
            <ChevronLeft className="mr-2 h-4 w-4" />
            Voltar para Obras
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <Button variant="ghost" asChild className="text-muted-foreground -ml-4">
            <Link href="/dashboard/obras">
              <ChevronLeft className="mr-2 h-4 w-4" />
              Voltar para Obras
            </Link>
          </Button>
          <h1 className="text-3xl font-bold font-headline mt-2">{obra.name}</h1>
        </div>
        <div className="flex items-center gap-2">
            <AddTransactionDialog type="revenue" obraId={id} trigger={
              <Button><Plus className="mr-2 h-4 w-4" /> Nova Receita</Button>
            } />
        </div>
      </div>
        
      <Card>
        <CardContent className="pt-6">
           <div className="grid grid-cols-1 md:grid-cols-5 gap-6 text-sm items-center">
                <div className="space-y-1 col-span-2">
                    <div className="flex justify-between items-center">
                      <p className="text-muted-foreground">Progresso</p>
                      <Badge variant={statusVariantMap[obra.status] ?? 'default'}>
                          {statusTextMap[obra.status]}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <Progress value={progress} className="w-full h-2" />
                        <span className="font-semibold text-base">{progress}%</span>
                    </div>
                </div>
                <div className="space-y-1">
                    <p className="text-muted-foreground">Valor do Contrato</p>
                    <p className="font-semibold text-base">{totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                </div>
                 <div className="space-y-1">
                    <p className="text-muted-foreground">Custo Atual</p>
                    <p className="font-semibold text-base">{paidExpense.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                </div>
                 <div className="space-y-1">
                    <p className="text-muted-foreground">Datas</p>
                    <p className="font-semibold">{safeFormatDate(obra.startDate)} - {safeFormatDate(obra.endDate)}</p>
                </div>
           </div>
        </CardContent>
      </Card>
      
      <Tabs defaultValue="custos">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 md:grid-cols-7">
            <TabsTrigger value="custos">Custos</TabsTrigger>
            <TabsTrigger value="atividades">Atividades</TabsTrigger>
            <TabsTrigger value="planilha-orcamentaria">Planilha Orçamentária</TabsTrigger>
            <TabsTrigger value="servicos">Serviços</TabsTrigger>
            <TabsTrigger value="relatorios">Relatórios (RDO)</TabsTrigger>
            <TabsTrigger value="equipe">Equipe</TabsTrigger>
            <TabsTrigger value="documentos">Documentos</TabsTrigger>
        </TabsList>
        <TabsContent value="custos" className="mt-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-2xl font-bold font-headline">Visão Geral Financeira da Obra</h2>
                    <p className="text-muted-foreground">Análise financeira detalhada do projeto: Orçado vs. Realizado.</p>
                </div>
                 <AddTransactionDialog type="expense" obraId={id} trigger={
                    <Button>Lançar Despesa na Obra</Button>
                } />
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
                 <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Valor do Contrato</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Custo Pendente</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-500">{pendingExpense.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Lucro Previsto</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${lucroPrevisto >= 0 ? 'text-gray-600' : 'text-red-500'}`}>
                          {lucroPrevisto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Gastos (Pagos)</CardTitle>
                    </CardHeader>
                    <CardContent>
                         <div className="text-2xl font-bold">
                            {paidExpense.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Saldo (Contrato x Custo)</CardTitle>
                    </CardHeader>
                    <CardContent>
                         <div className={`text-2xl font-bold ${saldo >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                            {saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </div>
                    </CardContent>
                </Card>
            </div>
             <Card className="mt-6">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Últimas Transações da Obra</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar transações..."
                            className="pl-9"
                            value={globalFilter}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                        />
                    </div>
                     <div className="flex items-center gap-2">
                        {table.getFilteredSelectedRowModel().rows.length > 0 && (
                            <div className="flex items-center gap-2">
                                <Button variant="destructive" size="sm" onClick={() => setItemsToDelete(table.getFilteredSelectedRowModel().rows.map(r => r.original))} disabled={isDeleting}>
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Excluir ({table.getFilteredSelectedRowModel().rows.length})
                                </Button>
                            </div>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">
                                Colunas <ChevronDown className="ml-2 h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Alternar colunas</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {table.getAllColumns().filter(c => c.getCanHide()).map(column => (
                                    <DropdownMenuCheckboxItem
                                        key={column.id}
                                        className="capitalize"
                                        checked={column.getIsVisible()}
                                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                                    >
                                        {column.id}
                                    </DropdownMenuCheckboxItem>
                                ))}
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
                                    : flexRender(
                                        header.column.columnDef.header,
                                        header.getContext()
                                        )}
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
                                    {flexRender(
                                        cell.column.columnDef.cell,
                                        cell.getContext()
                                    )}
                                    </TableCell>
                                ))}
                                </TableRow>
                            ))
                            ) : (
                            <TableRow>
                                <TableCell colSpan={columns.length} className="h-24 text-center">Nenhuma transação encontrada.</TableCell>
                            </TableRow>
                            )}
                        </TableBody>
                        </Table>
                    </div>
                     <div className="pt-4">
                        <DataTablePagination table={table} subject="transação" />
                    </div>
                </CardContent>
            </Card>
        </TabsContent>
        <TabsContent value="atividades" className="mt-6">
          <AtividadesTab obraId={id} />
        </TabsContent>
        <TabsContent value="planilha-orcamentaria" className="mt-6">
             <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm p-8">
                <div className="flex flex-col items-center gap-1 text-center">
                <h3 className="text-2xl font-bold tracking-tight">Em Breve</h3>
                <p className="text-sm text-muted-foreground">A aba de Planilha Orçamentária está em desenvolvimento.</p>
                </div>
            </div>
        </TabsContent>
        <TabsContent value="servicos" className="mt-6">
             <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm p-8">
                <div className="flex flex-col items-center gap-1 text-center">
                <h3 className="text-2xl font-bold tracking-tight">Em Breve</h3>
                <p className="text-sm text-muted-foreground">A aba de Serviços está em desenvolvimento.</p>
                </div>
            </div>
        </TabsContent>
        <TabsContent value="relatorios" className="mt-6">
             <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm p-8">
                <div className="flex flex-col items-center gap-1 text-center">
                <h3 className="text-2xl font-bold tracking-tight">Em Breve</h3>
                <p className="text-sm text-muted-foreground">A aba de Relatórios (RDO) está em desenvolvimento.</p>
                </div>
            </div>
        </TabsContent>
        <TabsContent value="equipe" className="mt-6">
            <EquipeTab obra={obra} />
        </TabsContent>
         <TabsContent value="documentos" className="mt-6">
             <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm p-8">
                <div className="flex flex-col items-center gap-1 text-center">
                <h3 className="text-2xl font-bold tracking-tight">Em Breve</h3>
                <p className="text-sm text-muted-foreground">A aba de Documentos está em desenvolvimento.</p>
                </div>
            </div>
        </TabsContent>
      </Tabs>
    </div>
    <AlertDialog open={itemsToDelete.length > 0} onOpenChange={(open) => !open && setItemsToDelete([])}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente a(s) transação(ões) selecionada(s).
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
            onOpenChange={(open) => !open && setItemToEditId(null)}
        />
    )}
    {itemToSettle && (
      <SettlementDialog 
        transaction={itemToSettle}
        open={!!itemToSettle}
        onOpenChange={(open) => !open && setItemToSettle(null)}
      />
    )}
    </>
  );
}
