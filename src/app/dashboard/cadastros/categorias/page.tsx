'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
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
    DropdownMenuItem,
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
import { Search, ChevronsUpDown, ArrowUp, ArrowDown, Trash2, ChevronDown, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useCollection, useFirestore } from '@/firebase';
import type { Categoria } from '@/lib/types';
import { collection, writeBatch, doc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { CreateCategoriaDialog } from '@/components/cadastros/categorias/create-categoria-dialog';
import { EditCategoriaDialog } from '@/components/cadastros/categorias/edit-categoria-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

export default function CategoriasPage() {
    const router = useRouter();
    const firestore = useFirestore();
    const { toast } = useToast();
    const categoriasQuery = React.useMemo(() => collection(firestore, 'db_categorias'), [firestore]);
    const { data: categoriasData, isLoading } = useCollection<Categoria>(categoriasQuery);
    
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const [rowSelection, setRowSelection] = React.useState({});
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [itemToDelete, setItemToDelete] = React.useState<Categoria | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [itemToEditId, setItemToEditId] = React.useState<string | null>(null);

    const data = React.useMemo(() => categoriasData || [], [categoriasData]);

    const getItemsToDelete = () => {
        if (itemToDelete) return [itemToDelete];
        const selectedRows = table.getFilteredSelectedRowModel().rows;
        return selectedRows.map(row => row.original);
    }

    const handleDelete = async () => {
        if (!firestore) return;
        const items = getItemsToDelete();
        if (items.length === 0) {
            toast({ title: "Nenhuma categoria selecionada", description: "Selecione as categorias que deseja excluir."});
            return;
        }

        setIsDeleting(true);
        try {
            const chunks: Categoria[][] = [];
            for (let i = 0; i < items.length; i += 500) {
                chunks.push(items.slice(i, i + 500));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(item => {
                    const docRef = doc(firestore, 'db_categorias', item.id);
                    batch.delete(docRef);
                });
                await batch.commit();
            }
            
            toast({
                title: 'Sucesso!',
                description: `${items.length} categoria(s) foram removidas.`,
            });
            table.resetRowSelection();
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao excluir categorias:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover as categorias.' });
        } finally {
            setIsDeleting(false);
            setItemToDelete(null);
            setIsDeleteDialogOpen(false);
        }
    }


    const columns: ColumnDef<Categoria>[] = [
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
      cell: ({ row }) => <div className="pl-4">{row.getValue('name')}</div>,
    },
    {
      accessorKey: 'type',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Tipo
            <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const type = row.getValue('type') as string;
        return (
            <Badge variant={type === 'receita' ? 'secondary' : 'outline'} className="capitalize">
                {type === 'receita' ? <ArrowUp className="mr-2 h-3 w-3 text-green-500" /> : <ArrowDown className="mr-2 h-3 w-3 text-red-500" />}
                {type}
            </Badge>
        )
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
                        <DropdownMenuItem onSelect={(e) => { e.stopPropagation(); setItemToEditId(row.original.id); }}>Editar</DropdownMenuItem>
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
                <h1 className="text-2xl font-bold font-headline">Categorias</h1>
                <p className="text-sm text-muted-foreground">Gerencie as categorias de transações financeiras.</p>
            </div>
            <CreateCategoriaDialog />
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
                                        {column.id === 'name' ? 'Nome' : column.id}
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
                            Nenhuma categoria encontrada.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                <div className="pt-4">
                    <DataTablePagination table={table} subject="categoria" />
                </div>
            </CardContent>
        </Card>
    </div>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={(open) => { if (!open) { setItemToDelete(null); setIsDeleteDialogOpen(false); } }}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente as categorias selecionadas.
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
        <EditCategoriaDialog 
            key={itemToEditId}
            categoriaId={itemToEditId} 
            open={!!itemToEditId} 
            onOpenChange={(open) => !open && setItemToEditId(null)} 
        />
    )}
    </>
  );
}
