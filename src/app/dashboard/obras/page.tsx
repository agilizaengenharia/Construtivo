'use client';
import { useMemo, useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Loader2, Search, PlusCircle, MoreHorizontal, ChevronsUpDown, ChevronDown } from "lucide-react";
import type { Obra } from "@/lib/types";
import { useCollection, useFirestore, useUser } from "@/firebase";
import { collection, query, where, doc, getDocs, writeBatch } from "firebase/firestore";
import { ObrasStats } from "@/components/dashboard/obras-stats";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
import { useToast } from "@/hooks/use-toast";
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
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import { useRouter } from "next/navigation";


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

const ProgressCell = ({ startDate, endDate }: { startDate: string, endDate: string }) => {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
      if (!startDate || !endDate || isNaN(new Date(startDate).getTime()) || isNaN(new Date(endDate).getTime())) {
        setProgress(0);
        return;
      }
      const start = new Date(startDate).getTime();
      const end = new Date(endDate).getTime();
      const now = new Date().getTime();

      if (now < start) {
        setProgress(0);
        return;
      }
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
      const calculatedProgress = Math.round((elapsedDuration / totalDuration) * 100);
      setProgress(calculatedProgress);
    }, [startDate, endDate]);

    return (
      <div className="flex items-center gap-2">
        <Progress value={progress} className="w-20 h-2" />
        <span className="text-muted-foreground text-xs">{progress}%</span>
      </div>
    );
};


export default function ObrasPage() {
  const { isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [obraToDelete, setObraToDelete] = useState<Obra | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});


  const obrasQuery = useMemo(() => {
    if (!firestore) return null;
    return collection(firestore, "db_obras");
  }, [firestore]);
  
  const { data: obras, isLoading: areObrasLoading } = useCollection<Obra>(obrasQuery);

  const tableData = useMemo(() => {
    if (!obras) return [];
    return obras;
  }, [obras]);


  const handleDeleteObra = async () => {
    if (!obraToDelete || !firestore) return;
    try {
        const atividadesQuery = query(collection(firestore, 'db_atividades'), where('obraId', '==', obraToDelete.id));
        const transacoesQuery = query(collection(firestore, 'db_transactions'), where('obraId', '==', obraToDelete.id));

        const [atividadesSnapshot, transacoesSnapshot] = await Promise.all([
            getDocs(atividadesQuery),
            getDocs(transacoesQuery)
        ]);

        const refsToDelete = [];
        atividadesSnapshot.forEach(doc => refsToDelete.push(doc.ref));
        transacoesSnapshot.forEach(doc => refsToDelete.push(doc.ref));
        refsToDelete.push(doc(firestore, 'db_obras', obraToDelete.id));

        const CHUNK_SIZE = 500;
        for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
            const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
            const batch = writeBatch(firestore);
            chunk.forEach(ref => batch.delete(ref));
            await batch.commit();
        }

        toast({
            title: "Sucesso!",
            description: `A obra "${obraToDelete.name}" e todos os seus dados foram excluídos.`,
        });
        router.refresh();
    } catch (error) {
        toast({
            variant: "destructive",
            title: "Erro",
            description: "Não foi possível excluir a obra.",
        });
        console.error("Error deleting obra: ", error);
    } finally {
        setObraToDelete(null);
    }
  }

  const columns = useMemo<ColumnDef<Obra>[]>(() => [
    {
        accessorKey: 'name',
        header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Obra<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
        cell: ({ row }) => (
            <div className="font-medium">{row.getValue('name')}</div>
          ),
    },
    {
        accessorKey: 'status',
        header: ({ column }) => (<Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>Status<ChevronsUpDown className="ml-2 h-4 w-4" /></Button>),
        cell: ({ row }) => (
            <Badge variant={statusVariantMap[row.original.status] ?? 'default'}>
              {statusTextMap[row.original.status]}
            </Badge>
          ),
    },
    {
        id: 'progress',
        header: 'Progresso',
        cell: ({ row }) => <ProgressCell startDate={row.original.startDate} endDate={row.original.endDate} />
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
                       <DropdownMenuItem asChild>
                           <Link href={`/dashboard/obras/${row.original.id}`}>
                               Ver detalhes
                           </Link>
                       </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                           <Link href={`/dashboard/obras/${row.original.id}/edit`}>
                               Editar
                           </Link>
                       </DropdownMenuItem>
                       <DropdownMenuSeparator />
                       <DropdownMenuItem
                           className="text-red-500"
                           onSelect={() => setObraToDelete(row.original)}
                       >
                           Excluir
                       </DropdownMenuItem>
                   </DropdownMenuContent>
               </DropdownMenu>
            </div>
        )
    }
  ], []);

  const [columnOrder, setColumnOrder] = useState<ColumnOrder>(
      () => columns.map(column => (column.id ?? (column as any).accessorKey))
  );

  const table = useReactTable({
    data: tableData,
    columns,
    state: {
      sorting,
      columnVisibility,
      globalFilter: searchTerm,
      columnOrder,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setSearchTerm,
    onColumnOrderChange: setColumnOrder,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });


  if (isUserLoading || areObrasLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-headline">Dashboard de Obras</h1>
            <p className="text-sm text-muted-foreground">
              Gerencie todas as suas obras em um só lugar
            </p>
          </div>
          <Button asChild className="bg-primary hover:bg-primary/90">
            <Link href="/dashboard/obras/new">
              <PlusCircle className="mr-2 h-4 w-4" />
              Nova Obra
            </Link>
          </Button>
        </div>

        <ObrasStats obras={obras || []} />

        <div className="border rounded-lg">
          <div className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                  <h2 className="text-lg font-bold font-headline">Lista de Obras</h2>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input 
                          placeholder="Buscar por nome..." 
                          className="pl-9"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                      />
                  </div>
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
                                {column.id === 'name' ? 'Obra' : column.id}
                            </DropdownMenuCheckboxItem>
                        ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
              </div>
          </div>

          <div className="border-t">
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
                            onClick={() => router.push(`/dashboard/obras/${row.original.id}`)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    router.push(`/dashboard/obras/${row.original.id}`)
                                }
                            }}
                            tabIndex={0}
                            className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-sm"
                        >
                            {row.getVisibleCells().map((cell) => (
                                <TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'actions') e.stopPropagation() }}>
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))
                ) : (
                    <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center">
                        Nenhuma obra encontrada.
                    </TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
          </div>
          <div className="p-4 border-t">
            <DataTablePagination table={table} subject="obra" />
          </div>
        </div>
      </div>
      <AlertDialog open={!!obraToDelete} onOpenChange={(open) => !open && setObraToDelete(null)}>
          <AlertDialogContent>
              <AlertDialogHeader>
                  <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                  <AlertDialogDescription>
                      Esta ação não pode ser desfeita. Isso excluirá permanentemente a obra &quot;{obraToDelete?.name}&quot; e todas as suas atividades e transações associadas.
                  </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                      onClick={handleDeleteObra}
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
