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
import { ChevronsUpDown, Trash2, Plus } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import type { ComposicaoDeServico } from '@/lib/types';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { CreateComposicaoDialog } from '@/components/orcamento/composicao-de-servico/create-composicao-dialog';

export default function ComposicaoDeServicoPage() {
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    const query = React.useMemo(() => collection(firestore, 'db_composicoes'), [firestore]);
    const { data, isLoading } = useCollection<ComposicaoDeServico>(query);
    
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);

    const tableData = React.useMemo(() => data || [], [data]);

    const handleDeleteAll = async () => {
        if (!firestore || tableData.length === 0) return;
        
        setIsDeleting(true);
        setIsDeleteDialogOpen(false);

        try {
            const chunks: ComposicaoDeServico[][] = [];
            for (let i = 0; i < tableData.length; i += 500) {
                chunks.push(tableData.slice(i, i + 500));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(item => {
                    const docRef = doc(firestore, 'db_composicoes', item.id);
                    batch.delete(docRef);
                });
                await batch.commit();
            }
            
            toast({
                title: 'Sucesso!',
                description: `Todas as ${tableData.length} composições foram removidas.`,
            });
            table.resetRowSelection();
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao excluir:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover as composições.' });
        } finally {
            setIsDeleting(false);
        }
    }


    const columns: ColumnDef<ComposicaoDeServico>[] = [
        {
            accessorKey: 'code',
            header: ({ column }) => (
                <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                    Código
                    <ChevronsUpDown className="ml-2 h-4 w-4" />
                </Button>
            ),
            cell: ({ row }) => <div className="pl-4">{row.original.code}</div>,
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
            accessorKey: 'totalCost',
            header: ({ column }) => (
                <div className="text-right">
                    <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                        Custo Total
                        <ChevronsUpDown className="ml-2 h-4 w-4" />
                    </Button>
                </div>
            ),
            cell: ({ row }) => {
                const amount = parseFloat(row.original.totalCost?.toString() || '0');
                const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
                return <div className="text-right font-medium">{formatted}</div>;
            },
        },
    ];

  const table = useReactTable({
    data: tableData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    state: {
        sorting,
    },
  });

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
                <h1 className="text-3xl font-bold font-headline">Composições de Serviço</h1>
                <p className="text-muted-foreground">Crie e gerencie as composições de custos para cada serviço.</p>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)} disabled={tableData.length === 0}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Limpar Composições
                </Button>
                <CreateComposicaoDialog />
            </div>
        </div>
        <Card>
            <CardHeader>
                <CardTitle>Composições Salvas</CardTitle>
                <CardDescription>Lista de todas as composições de serviço cadastradas.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                        <TableRow key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                            <TableHead key={header.id}>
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
                            Nenhuma composição encontrada.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                 <div className="pt-4">
                    <DataTablePagination table={table} subject="composição" />
                </div>
            </CardContent>
        </Card>
    </div>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente TODAS as composições de serviço.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                    onClick={handleDeleteAll}
                    disabled={isDeleting}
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
