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

import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MoreHorizontal, ChevronsUpDown, Loader2, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    DropdownMenuLabel,
    DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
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

import { useCollection, useFirestore } from '@/firebase';
import type { Atividade } from '@/lib/types';
import { collection, query, where, doc, writeBatch } from 'firebase/firestore';
import { CreateAtividadeDialog } from './create-atividade-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '../ui/data-table-pagination';

const statusVariantMap: Record<Atividade['status'], 'default' | 'secondary' | 'outline'> = {
  'Concluída': 'secondary',
  'Em Andamento': 'default',
  'A Fazer': 'outline',
};

const formatDate = (dateStr: string | undefined | null) => {
    if (!dateStr || isNaN(new Date(dateStr).getTime())) return 'N/A';
    return new Date(dateStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};

export function AtividadesTab({ obraId }: { obraId: string }) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [activityToDelete, setActivityToDelete] = React.useState<Atividade | null>(null);

  const atividadesQuery = React.useMemo(
    () => query(collection(firestore, 'db_atividades'), where('obraId', '==', obraId)),
    [firestore, obraId]
  );
  const { data: atividades, isLoading } = useCollection<Atividade>(atividadesQuery);
  
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  
  const data = React.useMemo(() => {
    if (!atividades) return [];
    // Sort client-side to prevent needing a composite index in Firestore
    return [...atividades].sort((a, b) => {
        const timeA = a.createdAt?.seconds ?? 0;
        const timeB = b.createdAt?.seconds ?? 0;
        return timeB - timeA; // Sort descending (newest first)
    });
  }, [atividades]);

  const handleDeleteActivity = async () => {
    if (!activityToDelete || !firestore) return;
    try {
        const batch = writeBatch(firestore);
        const activityRef = doc(firestore, 'db_atividades', activityToDelete.id);
        batch.delete(activityRef);
        await batch.commit();

        toast({
            title: "Sucesso!",
            description: "A atividade foi excluída.",
        });
    } catch (error) {
        toast({
            variant: "destructive",
            title: "Erro",
            description: "Não foi possível excluir a atividade.",
        });
        console.error("Error deleting activity: ", error);
    } finally {
        setActivityToDelete(null);
    }
  };

  const columns: ColumnDef<Atividade>[] = [
    {
      accessorKey: 'name',
      header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Tarefa<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
      cell: ({ row }) => (
          <div className="font-medium">{row.original.name}</div>
      ),
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Status
            <ChevronsUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const status = row.original.status;
        return <Badge variant={statusVariantMap[status] ?? 'outline'}>{status}</Badge>;
      },
    },
    {
      accessorKey: 'startDate',
      header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Início<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
      cell: ({ row }) => formatDate(row.original.startDate),
    },
    {
      accessorKey: 'endDate',
      header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Prazo<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
      cell: ({ row }) => formatDate(row.original.endDate),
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
                        <DropdownMenuItem>Detalhes</DropdownMenuItem>
                        <DropdownMenuItem>Editar</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-500"
                            onSelect={() => setActivityToDelete(row.original)}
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
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    state: { sorting, columnVisibility, columnOrder },
  });

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-headline">Plano de Atividades</CardTitle>
            <CardDescription>Acompanhe e gerencie todas as tarefas da obra.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <CreateAtividadeDialog obraId={obraId} />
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
                            {column.id === 'name' ? 'Tarefa' : column.id}
                        </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
            <div className="flex justify-center items-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        ) : (
        <>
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
                    <TableRow key={row.id}>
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
                        Nenhuma atividade encontrada para esta obra.
                    </TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
            </div>
            <div className="pt-4">
                <DataTablePagination table={table} subject="atividade" />
            </div>
        </>
        )}
      </CardContent>
    </Card>
     <AlertDialog open={!!activityToDelete} onOpenChange={(open) => !open && setActivityToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente a atividade &quot;{activityToDelete?.name}&quot;.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                    onClick={handleDeleteActivity}
                    className="bg-destructive hover:bg-destructive/90"
                >
                    Excluir
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
