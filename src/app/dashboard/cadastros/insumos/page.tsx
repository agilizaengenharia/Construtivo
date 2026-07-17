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
import { collection, writeBatch, doc } from 'firebase/firestore';
import { useCollection, useFirestore } from '@/firebase';
import type { Insumo } from '@/lib/types';
import { Loader2, Search, ChevronsUpDown, Trash2, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { CreateInsumoDialog } from '@/components/cadastros/insumos/create-insumo-dialog';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

export default function InsumosPage() {
  const firestore = useFirestore();
  const { toast } = useToast();

  const insumosQuery = React.useMemo(() => collection(firestore, 'db_insumos'), [firestore]);
  const { data: insumosData, isLoading, error } = useCollection<Insumo>(insumosQuery);

  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);

  const data = React.useMemo(() => insumosData || [], [insumosData]);

  const handleDelete = async () => {
    if (!firestore) return;
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) {
        toast({ title: "Nenhum insumo selecionado", description: "Selecione os insumos que deseja excluir."});
        return;
    }

    setIsDeleting(true);
    try {
        const itemsToDelete = selectedRows.map(row => row.original);
        const chunks: Insumo[][] = [];
        for (let i = 0; i < itemsToDelete.length; i += 500) {
            chunks.push(itemsToDelete.slice(i, i + 500));
        }

        for (const chunk of chunks) {
            const batch = writeBatch(firestore);
            chunk.forEach(item => {
                const docRef = doc(firestore, 'db_insumos', item.id);
                batch.delete(docRef);
            });
            await batch.commit();
        }
        
        toast({
            title: 'Sucesso!',
            description: `${itemsToDelete.length} insumo(s) foram removidos.`,
        });
        table.resetRowSelection();
    } catch (error: any) {
        console.error("Erro ao excluir insumos:", error);
        toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover os insumos.' });
    } finally {
        setIsDeleting(false);
        setIsDeleteDialogOpen(false);
    }
  }


  const columns: ColumnDef<Insumo>[] = [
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
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Nome
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => <div className="capitalize pl-4">{row.getValue('name')}</div>,
    },
    {
      accessorKey: 'code',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Código
          <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => <div>{row.original.code}</div>,
    },
     {
      accessorKey: 'category',
      header: 'Categoria',
      cell: ({ row }) => <div>{row.original.category}</div>,
    },
    {
      accessorKey: 'unit',
      header: 'Unidade',
      cell: ({ row }) => <div>{row.original.unit}</div>,
    },
     {
      accessorKey: 'referencePrice',
      header: ({ column }) => (
        <div className='text-right'>
            <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
              Preço Ref.
              <ChevronsUpDown className="ml-2 h-4 w-4" />
            </Button>
        </div>
      ),
      cell: ({ row }) => {
        const amount = parseFloat(row.original.referencePrice?.toString() || '0');
        const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
        return <div className="text-right font-medium">{formatted}</div>;
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = row.original.status || 'Ativo';
        return <Badge variant={status === 'Ativo' ? 'secondary' : 'outline'}>{status}</Badge>;
      },
    },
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

  if (error) {
    return <div className="text-red-500">Erro ao carregar insumos. Verifique o console.</div>
  }

  return (
    <>
    <div className='space-y-6'>
        <div className="flex items-center justify-between">
            <div>
                <h1 className="text-3xl font-bold font-headline">Insumos</h1>
                <p className="text-muted-foreground">Gerencie todos os materiais e produtos utilizados nas obras.</p>
            </div>
            <CreateInsumoDialog />
        </div>
        <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    placeholder="BUSCAR POR NOME, CÓDIGO..."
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
                                {column.id}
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
                    >
                        {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'select') e.stopPropagation() }}>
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
                        Nenhum insumo encontrado.
                    </TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
            </div>
            <div className="pt-4">
                <DataTablePagination table={table} subject="insumo" />
            </div>
        </div>
    </div>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente os insumos selecionados.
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
    </>
  );
}
