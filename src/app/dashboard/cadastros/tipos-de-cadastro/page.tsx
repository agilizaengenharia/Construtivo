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
import { Search, ListFilter, MoreHorizontal, Tag, ChevronsUpDown, Loader2, Trash2, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useCollection, useFirestore } from '@/firebase';
import { collection, doc, writeBatch } from 'firebase/firestore';
import type { TipoDeCadastro } from '@/lib/types';
import { CreateTipoDialog } from '@/components/cadastros/tipos-de-cadastro/create-tipo-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

type DisplayCadastroType = {
  id: string;
  name: string;
  type: 'Padrão' | 'Customizado';
};

const padraoData: DisplayCadastroType[] = [
  { id: 'padrao-1', name: 'Cliente', type: 'Padrão' },
  { id: 'padrao-2', name: 'Fornecedor', type: 'Padrão' },
  { id: 'padrao-3', name: 'Funcionário', type: 'Padrão' },
];

export default function TiposCadastroPage() {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  
  const firestore = useFirestore();
  const { toast } = useToast();
  const customTiposQuery = React.useMemo(() => collection(firestore, 'db_tipos_cadastro'), [firestore]);
  const { data: customTiposData, isLoading } = useCollection<TipoDeCadastro>(customTiposQuery);

  const tableData = React.useMemo(() => {
    const customTipos: DisplayCadastroType[] = (customTiposData || []).map(d => ({ ...d, type: 'Customizado' }));
    return [...padraoData, ...customTipos];
  }, [customTiposData]);

  const handleDelete = async () => {
    if (!firestore) return;
    const itemsToDelete = table.getFilteredSelectedRowModel().rows
      .filter(row => row.original.type === 'Customizado')
      .map(row => row.original);
      
    if (itemsToDelete.length === 0) {
        toast({ title: "Nenhum item customizado selecionado", description: "Apenas tipos customizados podem ser excluídos."});
        return;
    }

    setIsDeleting(true);
    try {
        const chunks: DisplayCadastroType[][] = [];
        for (let i = 0; i < itemsToDelete.length; i += 500) {
            chunks.push(itemsToDelete.slice(i, i + 500));
        }

        for (const chunk of chunks) {
            const batch = writeBatch(firestore);
            chunk.forEach(item => {
                const docRef = doc(firestore, 'db_tipos_cadastro', item.id);
                batch.delete(docRef);
            });
            await batch.commit();
        }
        
        toast({
            title: 'Sucesso!',
            description: `${itemsToDelete.length} tipo(s) de cadastro foram removidos.`,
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


  const columns: ColumnDef<DisplayCadastroType>[] = [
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
          disabled={row.original.type === 'Padrão'}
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
      cell: ({ row }) => (
        <Badge variant={row.getValue('type') === 'Padrão' ? 'secondary' : 'outline'} className="font-normal">
            <Tag className="mr-2 h-3 w-3" />
            {row.getValue('type')}
        </Badge>
      ),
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
                        <DropdownMenuItem>Ver detalhes</DropdownMenuItem>
                        <DropdownMenuItem disabled={row.original.type === 'Padrão'}>Editar</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                            className="text-red-500" 
                            disabled={row.original.type === 'Padrão'}
                            onSelect={() => {
                                if(row.original.type === 'Customizado') {
                                    table.resetRowSelection();
                                    row.toggleSelected(true);
                                    setIsDeleteDialogOpen(true);
                                }
                            }}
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
    enableRowSelection: row => row.original.type === 'Customizado',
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
                <h1 className="text-3xl font-bold font-headline">Tipos de Cadastro</h1>
                <p className="text-muted-foreground">Gerencie as categorias para seus cadastros.</p>
            </div>
            <CreateTipoDialog />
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
                            <TableRow key={row.original.id} data-state={row.getIsSelected() && 'selected'}>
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
                            Nenhum tipo de cadastro encontrado.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                <div className="pt-4">
                    <DataTablePagination table={table} subject="tipo" />
                </div>
            </CardContent>
        </Card>
    </div>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente os tipos customizados selecionados. Tipos padrão não podem ser excluídos.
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
