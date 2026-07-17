'use client';

import * as React from 'react';
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  ColumnOrder,
} from '@tanstack/react-table';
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
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { useCollection, useFirestore } from '@/firebase';
import type { Pessoa, Transacao } from '@/lib/types';
import { Loader2, Search, ChevronsUpDown, Trash2, ChevronDown, MoreHorizontal, Merge } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CreateEditPersonDialog } from '@/components/cadastros/pessoas/create-edit-person-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

export default function PessoasCadastroPage() {
  const firestore = useFirestore();
  const { toast } = useToast();
  const pessoasQuery = React.useMemo(() => collection(firestore, 'db_pessoas'), [firestore]);
  const { data: pessoasData, isLoading: arePessoasLoading } = useCollection<Pessoa>(pessoasQuery);

  const transactionsQuery = React.useMemo(() => collection(firestore, 'db_transactions'), [firestore]);
  const { data: transactionsData, isLoading: areTransactionsLoading } = useCollection<Transacao>(transactionsQuery);

  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'paidAmount', desc: true }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({ ie: false, im: false, cnae: false });
  const [rowSelection, setRowSelection] = React.useState({});
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isMerging, setIsMerging] = React.useState(false);
  const [itemToDelete, setItemToDelete] = React.useState<Pessoa | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [isMergeDialogOpen, setIsMergeDialogOpen] = React.useState(false);
  const [itemToEditId, setItemToEditId] = React.useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);

  const data = React.useMemo(() => pessoasData || [], [pessoasData]);

  const paidToPersonTotals = React.useMemo(() => {
    if (!transactionsData || !pessoasData) return new Map<string, number>();

    const pessoasMapById = new Map(pessoasData.map(p => [p.id, p]));
    const pessoasMapByName = new Map(pessoasData.map(p => [p.name, p]));

    const totals = new Map<string, number>();
    for (const transaction of transactionsData) {
      const status = String(transaction.status || '').toLowerCase();
      const type = String(transaction.type || '').toLowerCase();
      
      if (type === 'expense' && status === 'paid') {
        let personId = transaction.supplierId;
        
        if (!personId && transaction.fornecedor_cliente) {
            if (pessoasMapById.has(transaction.fornecedor_cliente)) {
                personId = transaction.fornecedor_cliente;
            } else {
                const person = pessoasMapByName.get(transaction.fornecedor_cliente);
                if (person) {
                    personId = person.id;
                }
            }
        }

        if (personId) {
            const totalAmount = transaction.value ?? transaction.amount ?? 0;
            const paidAmount = transaction.paidValue ?? transaction.paidAmount ?? totalAmount;
            totals.set(personId, (totals.get(personId) || 0) + paidAmount);
        }
      }
    }
    return totals;
  }, [transactionsData, pessoasData]);
  
  const getSelectedItems = () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    return selectedRows.map(row => row.original);
  }

  const handleDelete = async () => {
    if (!firestore) return;
    const items = itemToDelete ? [itemToDelete] : getSelectedItems();
    if (items.length === 0) {
        toast({ title: "Nenhum item selecionado", description: "Selecione os itens que deseja excluir."});
        return;
    }

    setIsDeleting(true);
    try {
        const chunks: Pessoa[][] = [];
        for (let i = 0; i < items.length; i += 500) {
            chunks.push(items.slice(i, i + 500));
        }
        
        for (const chunk of chunks) {
            const batch = writeBatch(firestore);
            chunk.forEach(item => {
                const docRef = doc(firestore, 'db_pessoas', item.id);
                batch.delete(docRef);
            });
            await batch.commit();
        }
        
        toast({
            title: 'Sucesso!',
            description: `${items.length} registro(s) foram removidos.`,
        });
        table.resetRowSelection();
    } catch (error: any) {
        console.error("Erro ao excluir:", error);
        toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover os registros.' });
    } finally {
        setIsDeleting(false);
        setItemToDelete(null);
        setIsDeleteDialogOpen(false);
    }
  }

  const handleMerge = async () => {
    if (!firestore) return;
    const items = getSelectedItems();
    if (items.length < 2) {
        toast({ variant: 'destructive', title: "Seleção insuficiente", description: "Selecione pelo menos dois cadastros para mesclar."});
        return;
    }

    setIsMerging(true);
    try {
        // Ordena por quantidade de campos preenchidos para escolher o mestre
        const sortedItems = [...items].sort((a, b) => {
            const countFields = (obj: any) => Object.values(obj).filter(v => v !== null && v !== undefined && v !== '' && v !== false).length;
            return countFields(b) - countFields(a);
        });

        const master = { ...sortedItems[0] };
        const duplicates = sortedItems.slice(1);
        
        const batch = writeBatch(firestore);

        duplicates.forEach(dup => {
            // Consolida funções
            if (dup.isCliente) master.isCliente = true;
            if (dup.isFornecedor) master.isFornecedor = true;
            if (dup.isFuncionario) master.isFuncionario = true;

            // Preenche campos vazios do mestre com dados dos duplicados
            (Object.keys(dup) as Array<keyof Pessoa>).forEach(key => {
                if (!master[key] && dup[key] && typeof master[key] !== 'boolean') {
                    (master as any)[key] = dup[key];
                }
            });

            // Deleta a duplicata
            const docRef = doc(firestore, 'db_pessoas', dup.id);
            batch.delete(docRef);
        });

        // Atualiza o mestre
        const masterRef = doc(firestore, 'db_pessoas', master.id);
        const { id, ...masterData } = master;
        batch.update(masterRef, masterData as any);

        await batch.commit();
        
        toast({
            title: 'Sucesso!',
            description: `${duplicates.length} cadastros foram mesclados em "${master.name}".`,
        });
        table.resetRowSelection();
    } catch (error: any) {
        console.error("Erro ao mesclar:", error);
        toast({ variant: 'destructive', title: 'Erro ao mesclar', description: 'Não foi possível realizar a mesclagem.' });
    } finally {
        setIsMerging(false);
        setIsMergeDialogOpen(false);
    }
  }


  const columns: ColumnDef<Pessoa>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          }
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
      accessorKey: 'name',
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Nome / Razão Social
            <ChevronsUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div className="capitalize pl-4">
          <div className="font-medium">{row.getValue('name')}</div>
          {row.original.razaoSocial && row.original.tipoPessoa === 'pessoa_juridica' && (
            <div className="text-xs text-muted-foreground">{row.original.razaoSocial}</div>
          )}
        </div>
      ),
    },
    {
        accessorKey: 'roles',
        header: 'Funções',
        cell: ({ row }) => {
          const roles = [];
          if (row.original.isCliente) roles.push(<Badge key="cliente" variant="secondary" className="mr-1">Cliente</Badge>);
          if (row.original.isFornecedor) roles.push(<Badge key="fornecedor" variant="outline" className="mr-1">Fornecedor</Badge>);
          if (row.original.isFuncionario) roles.push(<Badge key="funcionario" variant="default" className="mr-1">Funcionário</Badge>);
          return <div className="flex items-center">{roles}</div>;
        },
      },
    {
      accessorKey: 'cpfCnpj',
      header: 'CPF/CNPJ',
      cell: ({ row }) => <div>{row.original.cpfCnpj || 'N/A'}</div>,
    },
    {
      accessorKey: 'ie',
      header: 'I.E.',
      cell: ({ row }) => <div>{row.original.ie || 'N/A'}</div>,
    },
    {
      accessorKey: 'im',
      header: 'I.M.',
      cell: ({ row }) => <div>{row.original.im || 'N/A'}</div>,
    },
    {
      accessorKey: 'cnae',
      header: 'CNAE',
      cell: ({ row }) => <div>{row.original.cnae || 'N/A'}</div>,
    },
    {
      accessorKey: 'email',
      header: 'Contato',
      cell: ({ row }) => <div className="lowercase">{row.original.email}</div>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = row.original.status || 'Ativo';
        return <Badge variant={status === 'Ativo' ? 'secondary' : 'outline'}>{status}</Badge>;
      },
    },
    {
      id: 'paidAmount',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Valores Pagos
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      accessorFn: (row) => paidToPersonTotals.get(row.id) || 0,
      cell: ({ row }) => {
        const amount = row.getValue('paidAmount') as number;
        return (
          <div className="text-right font-medium">
            {amount.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            })}
          </div>
        );
      },
    },
    {
        id: 'actions',
        cell: ({ row }) => (
            <div className="text-right">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Ações</DropdownMenuLabel>
                        <DropdownMenuItem onSelect={(e) => { e.stopPropagation(); setItemToEditId(row.original.id) }}>
                            Editar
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
        ),
    }
  ];

  const [columnOrder, setColumnOrder] = React.useState<ColumnOrder>(
    () => columns.map(column => column.id ?? (column as any).accessorKey)
  );

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onColumnOrderChange: setColumnOrder,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      columnOrder,
    },
  });
  
  const selectedRowCount = Object.keys(rowSelection).length;
  
  const isLoading = arePessoasLoading || areTransactionsLoading;

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  const columnLabels: Record<string, string> = {
    name: 'Nome / Razão Social',
    roles: 'Funções',
    cpfCnpj: 'CPF/CNPJ',
    ie: 'Inscrição Estadual',
    im: 'Inscrição Municipal',
    cnae: 'CNAE',
    email: 'Contato',
    status: 'Status',
    paidAmount: 'Valores Pagos'
  };


  return (
    <>
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
            <h1 className="text-3xl font-bold font-headline">Pessoas</h1>
            <p className="text-muted-foreground">Gerencie seus clientes, fornecedores e funcionários.</p>
        </div>
        <div className="flex items-center gap-2">
            {selectedRowCount >= 2 && (
                <Button variant="outline" onClick={() => setIsMergeDialogOpen(true)} disabled={isMerging}>
                    <Merge className="mr-2 h-4 w-4 text-blue-600" />
                    Mesclar Selecionados ({selectedRowCount})
                </Button>
            )}
            <Button onClick={() => setIsCreateOpen(true)}>Novo Cadastro</Button>
        </div>
      </div>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between pb-4">
            <div className='flex items-center gap-2'>
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome..."
                  value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                  onChange={(event) =>
                    table.getColumn('name')?.setFilterValue(event.target.value)
                  }
                  className="pl-9"
                />
              </div>
               {selectedRowCount > 0 && (
                  <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)} disabled={isDeleting}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Excluir ({selectedRowCount})
                  </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="ml-auto">
                        Colunas <ChevronDown className="ml-2 h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Alternar colunas</DropdownMenuLabel>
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
                                {columnLabels[column.id] || column.id}
                            </DropdownMenuCheckboxItem>
                            )
                        })}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
          </div>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      return (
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
                      );
                    })}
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
                        <TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'actions' || cell.column.id === 'select') e.stopPropagation() }}>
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
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      Nenhum registro encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="pt-4">
            <DataTablePagination table={table} subject="pessoa" />
          </div>
        </CardContent>
      </Card>
    </div>
     <AlertDialog open={isDeleteDialogOpen} onOpenChange={(open) => { if (!open) { setItemToDelete(null); setIsDeleteDialogOpen(false); }}}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente o(s) registro(s) selecionado(s).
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

    <AlertDialog open={isMergeDialogOpen} onOpenChange={setIsMergeDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                    <Merge className="h-5 w-5 text-blue-600" />
                    Confirmar Mesclagem de Cadastros
                </AlertDialogTitle>
                <AlertDialogDescription>
                    O sistema irá consolidar os {selectedRowCount} registros selecionados em um único cadastro. 
                    As funções (Cliente, Fornecedor, Funcionário) serão somadas e os campos vazios serão preenchidos.
                    Esta ação excluirá os registros duplicados e manterá apenas o mais completo.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                    onClick={handleMerge}
                    disabled={isMerging}
                    className="bg-blue-600 hover:bg-blue-700"
                >
                    {isMerging ? 'Mesclando...' : 'Confirmar e Mesclar'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    
    <CreateEditPersonDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
    />
    
    {itemToEditId && (
        <CreateEditPersonDialog
            key={itemToEditId}
            pessoaId={itemToEditId}
            open={!!itemToEditId}
            onOpenChange={(open) => !open && setItemToEditId(null)}
        />
    )}
    </>
  );
}
