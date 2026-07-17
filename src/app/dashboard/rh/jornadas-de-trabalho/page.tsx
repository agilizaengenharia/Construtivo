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
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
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
import { Search, ChevronsUpDown, Trash2, MoreHorizontal } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import type { JornadaDeTrabalho } from '@/lib/types';
import { collection, writeBatch, doc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { CreateEditJornadaDialog } from '@/components/rh/jornadas-de-trabalho/create-edit-jornada-dialog';
import { useToast } from '@/hooks/use-toast';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { Badge } from '@/components/ui/badge';

const calculateDailyHours = (jornada: JornadaDeTrabalho): number => {
    const { entrada, saidaAlmoco, retornoAlmoco, saida } = jornada;

    if (!entrada || !saida) return 0;

    const parseTime = (timeStr: string | undefined): number | null => {
        if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return null;
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    };

    const entradaMin = parseTime(entrada);
    const saidaMin = parseTime(saida);

    if (entradaMin === null || saidaMin === null) return 0;
    
    const saidaAlmocoMin = parseTime(saidaAlmoco);
    const retornoAlmocoMin = parseTime(retornoAlmoco);

    let totalMinutes = 0;
    if (saidaAlmocoMin !== null && retornoAlmocoMin !== null && entradaMin < saidaAlmocoMin && saidaAlmocoMin < retornoAlmocoMin && retornoAlmocoMin < saidaMin) {
        totalMinutes = (saidaAlmocoMin - entradaMin) + (saidaMin - retornoAlmocoMin);
    } else {
        totalMinutes = saidaMin - entradaMin;
    }

    return totalMinutes > 0 ? totalMinutes / 60 : 0;
};


export default function JornadasDeTrabalhoPage() {
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    const query = React.useMemo(() => collection(firestore, 'db_jornadas_trabalho'), [firestore]);
    const { data: jornadasData, isLoading } = useCollection<JornadaDeTrabalho>(query);
    
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [itemToDelete, setItemToDelete] = React.useState<JornadaDeTrabalho | null>(null);
    const [itemToEditId, setItemToEditId] = React.useState<string | null>(null);
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const data = React.useMemo(() => jornadasData || [], [jornadasData]);

    const handleDelete = async () => {
        if (!firestore || !itemToDelete) return;

        setIsDeleting(true);
        try {
            const batch = writeBatch(firestore);
            const docRef = doc(firestore, 'db_jornadas_trabalho', itemToDelete.id);
            batch.delete(docRef);
            await batch.commit();
            
            toast({
                title: 'Sucesso!',
                description: `Jornada "${itemToDelete.name}" removida.`,
            });
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao excluir:", error);
            toast({ variant: 'destructive', title: 'Erro ao excluir', description: 'Não foi possível remover a jornada.' });
        } finally {
            setIsDeleting(false);
            setItemToDelete(null);
        }
    }


    const columns: ColumnDef<JornadaDeTrabalho>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => (
                <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                    Nome da Jornada
                    <ChevronsUpDown className="ml-2 h-4 w-4" />
                </Button>
            ),
            cell: ({ row }) => <div className="pl-4 font-medium">{row.getValue('name')}</div>,
        },
        { accessorKey: 'entrada', header: 'Entrada' },
        { accessorKey: 'saida', header: 'Saída' },
        {
            id: 'diasDeTrabalho',
            header: 'Dias da Semana',
            cell: ({ row }) => {
                const dias = row.original.diasDeTrabalho || [];
                const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                const sortedDias = [...dias].sort((a,b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b)); // sort Mon-Sun
                return (
                    <div className="flex gap-1">
                        {sortedDias.map(dia => <Badge key={dia} variant="outline" className="font-normal w-9 justify-center">{weekDays[dia]}</Badge>)}
                    </div>
                )
            }
        },
        {
            id: 'horasDia',
            header: ({ column }) => (
              <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                Horas/Dia
                <ChevronsUpDown className="ml-2 h-4 w-4" />
              </Button>
            ),
            accessorFn: row => calculateDailyHours(row),
            cell: ({ row }) => {
                const dailyHours = row.getValue('horasDia') as number;
                return <div className="text-center font-medium">{dailyHours > 0 ? `${dailyHours.toFixed(2).replace('.',',')}h` : '--'}</div>;
            }
        },
        {
            id: 'horasSemana',
            header: () => <div className="text-center">Horas/Semana</div>,
            cell: ({ row }) => {
                const dailyHours = calculateDailyHours(row.original);
                const weeklyHours = dailyHours * (row.original.diasDeTrabalho?.length || 0);
                return <div className="text-center">{weeklyHours > 0 ? `${weeklyHours.toFixed(2).replace('.',',')}h` : '--'}</div>;
            }
        },
        {
            id: 'actions',
            cell: ({ row }) => (
                <div className="text-right">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Abrir menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Ações</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={(e) => { e.stopPropagation(); setItemToEditId(row.original.id) }}>Editar</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-500" onSelect={(e) => { e.stopPropagation(); setItemToDelete(row.original) }}>
                                Excluir
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        }
    ];

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    state: {
        sorting,
        globalFilter,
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
                <h1 className="text-3xl font-bold font-headline">Jornadas de Trabalho</h1>
                <p className="text-muted-foreground">Gerencie os modelos de jornada de trabalho da sua empresa.</p>
            </div>
            <Button onClick={() => setIsCreateOpen(true)}>Nova Jornada</Button>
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
                    </div>
                </div>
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
                            <TableRow 
                                key={row.id} 
                                data-state={row.getIsSelected() && 'selected'} 
                                className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-sm" 
                                onClick={() => setItemToEditId(row.original.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') setItemToEditId(row.original.id)
                                }}
                                tabIndex={0}>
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
                            <TableCell
                            colSpan={columns.length}
                            className="h-24 text-center"
                            >
                            Nenhuma jornada encontrada.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    </Table>
                </div>
                 <div className="pt-4">
                    <DataTablePagination table={table} subject="jornada" />
                </div>
            </CardContent>
        </Card>
    </div>
    <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Isso excluirá permanentemente a jornada de trabalho.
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

    <CreateEditJornadaDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
    />
    
    {itemToEditId && (
        <CreateEditJornadaDialog
            key={itemToEditId}
            jornadaId={itemToEditId}
            open={!!itemToEditId}
            onOpenChange={(open) => !open && setItemToEditId(null)}
        />
    )}
    </>
  );
}
