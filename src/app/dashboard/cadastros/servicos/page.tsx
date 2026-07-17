'use client';

import * as React from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  SortingState,
  VisibilityState,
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
} from "@/components/ui/alert-dialog";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Search, ChevronsUpDown, Trash2, ChevronDown } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import type { Servico } from '@/lib/types';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { CreateServicoDialog } from '@/components/cadastros/servicos/create-servico-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

export default function ServicosPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const query = React.useMemo(() => collection(firestore, 'db_servicos'), [firestore]);
    const { data, isLoading } = useCollection<Servico>(query);
    
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const [rowSelection, setRowSelection] = React.useState({});
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({
        description: false,
    });
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);

    const tableData = React.useMemo(() => data || [], [data]);

    const handleDelete = async () => {
        if (!firestore) return;
        const selectedRows = table.getFilteredSelectedRowModel().rows;
        if (selectedRows.length === 0) {
            toast({ title: "Nenhum item selecionado", description: "Selecione os itens para excluir."});
            return;
        }

        setIsDeleting(true);
        try {
            const itemsToDelete = selectedRows.map(row => row.original);
            const chunks: Servico[][] = [];
            for (let i = 0; i < itemsToDelete.length; i += 500) {
                chunks.push(itemsToDelete.slice(i, i + 500));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(item => {
                    const docRef = doc(firestore, 'db_servicos', item.id);
                    batch.delete(docRef);
                });
                await batch.commit();
            }
            
            toast({
                title: 'Sucesso!',
                description: `${itemsToDelete.length} serviço(s) foram removidos.`,
            });
            table.resetRowSelection();
        } catch (error: any) {
            console.error("Erro ao excluir:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover os itens.' });
        } finally {
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        }
    }


    const columns: ColumnDef<Servico>[] = [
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
            header: ({ column }) => (
                <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                    Nome
                    <ChevronsUpDown className="ml-2 h-4 w-4" />
                </Button>
            ),
            cell: ({ row }) => <div className="pl-4 font-medium">{row.getValue('name')}</div>,
        },
        {
            accessorKey: 'description',
            header: 'Descrição',
        },
        {
            accessorKey: 'unit',
            header: 'Unidade',
        },
        {
            accessorKey: 'price',
            header: ({ column }) => (
                <div className="text-right">
                    <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                        Preço
                        <ChevronsUpDown className="ml-2 h-4 w-4" />
                    </Button>
                </div>
            ),
            cell: ({ row }) => {
                const amount = parseFloat(row.original.price?.toString() || '0');
                const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
                return <div className="text-right font-medium">{formatted}</div>;
            },
        },
    ];

  const [columnOrder, setColumnOrder] = React.useState<ColumnOrder>(
    () => columns.map(column => column.id ?? (column as any).accessorKey)
  );

  const table = useReactTable({
    data: tableData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    state: {
        sorting,
        globalFilter,
        rowSelection,
        columnVisibility,
        columnOrder,
    },
  });

  const selectedRowCount = Object.keys(rowSelection).length;

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center p-8">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
        <div className="flex items-center justify-between">
            <div>
                <h1 className="text-3xl font-bold font-headline">Serviços</h1>
                <p className="text-muted-foreground">Gerencie os serviços que sua empresa oferece.</p>
            </div>
            <CreateServicoDialog />
        </div>
        <Card>
            <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="relative w-full max-w-sm">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                            placeholder="BUSCAR POR NOME..."
                            className="pl-9"
                            value={globalFilter}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            />
                        </div>
                        {selectedRowCount > 0 && (
                            <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)} disabled={isDeleting}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Excluir ({selectedRowCount})
                            </Button>
                        )}
                    </div>
                     <div className='flex items-center gap-2'>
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
                            <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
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
                            Nenhum serviço encontrado.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                <div className="pt-4">
                    <DataTablePagination table={table} subject="serviço" />
                </div>
            </CardContent>
        </Card>
    </div>
     <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente os itens selecionados.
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
