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
import { collection, doc, writeBatch, query, where } from 'firebase/firestore';
import { useCollection, useFirestore } from '@/firebase';
import type { Pessoa } from '@/lib/types';
import { Loader2, Search, ChevronsUpDown, Trash2, ChevronDown, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CreateEditPersonDialog } from '@/components/cadastros/pessoas/create-edit-person-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { parseDateString } from '@/lib/utils';

const safeFormatDate = (dateValue: any): string => {
    if (!dateValue) return 'N/A';
    const date = parseDateString(dateValue);
    if (!date || isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};


export default function QuadroDeFuncionariosPage() {
  const firestore = useFirestore();
  const { toast } = useToast();
  // Changed query to filter for funcionarios
  const funcionariosQuery = React.useMemo(() => query(collection(firestore, 'db_pessoas'), where('isFuncionario', '==', true)), [firestore]);
  const { data: funcionariosData, isLoading } = useCollection<Pessoa>(funcionariosQuery);

  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'admissionDate', desc: true }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [itemToDelete, setItemToDelete] = React.useState<Pessoa | null>(null);
  const [itemToEditId, setItemToEditId] = React.useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);

  const data = React.useMemo(() => funcionariosData || [], [funcionariosData]);
  
  const getItemsToDelete = () => {
    if (itemToDelete) return [itemToDelete];
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    return selectedRows.map(row => row.original);
  }

  const handleDelete = async () => {
    if (!firestore) return;
    const items = getItemsToDelete();
    if (items.length === 0) {
        toast({ title: "Nenhum item selecionado", description: "Selecione os itens que deseja excluir."});
        return;
    }

    setIsDeleting(true);
    setItemToDelete(null);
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
            Nome
            <ChevronsUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div className="capitalize pl-4">
          {row.getValue('name')}
        </div>
      ),
    },
    {
      accessorKey: 'role',
      header: 'Cargo',
      cell: ({ row }) => <div>{row.original.role || 'N/A'}</div>,
    },
    {
      accessorKey: 'admissionDate',
      header: 'Data de Admissão',
      cell: ({ row }) => safeFormatDate(row.original.admissionDate),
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
                        <DropdownMenuItem onSelect={() => setItemToEditId(row.original.id)}>
                            Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                            className="text-red-500"
                            onSelect={() => setItemToDelete(row.original)}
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

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
            <h1 className="text-3xl font-bold font-headline">Quadro de Funcionários</h1>
            <p className="text-muted-foreground">Gerencie todos os funcionários da sua empresa.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>Novo Funcionário</Button>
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
                  <Button variant="destructive" onClick={() => setItemToDelete(data[0])} disabled={isDeleting}>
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
                                {column.id === 'name' ? 'Nome' : column.id === 'admissionDate' ? 'Data de Admissão' : column.id}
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
                      className="cursor-pointer"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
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
                      Nenhum funcionário encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="pt-4">
            <DataTablePagination table={table} subject="funcionário" />
          </div>
        </CardContent>
      </Card>
    </div>
     <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente os registros selecionados.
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
    
    <CreateEditPersonDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        defaultRole={{ isFuncionario: true, isCliente: false, isFornecedor: false }}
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
