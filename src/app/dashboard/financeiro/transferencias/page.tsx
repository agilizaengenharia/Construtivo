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
  RowSelectionState,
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useFirestore, useCollection } from '@/firebase';
import { collection, writeBatch, doc } from 'firebase/firestore';
import { Loader2, ArrowRightLeft, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Transacao, Obra, CentroDeCusto } from '@/lib/types';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { parseDateString } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/ui/searchable-select';

export default function TransferenciasPage() {
  const { toast } = useToast();
  const firestore = useFirestore();
  
  // Page State
  const [transferType, setTransferType] = React.useState<'obra' | 'centro_custo'>('obra');
  const [originId, setOriginId] = React.useState<string>('');
  const [destinationId, setDestinationId] = React.useState<string>('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Table State
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  // Data Fetching
  const { data: transactions, isLoading: isLoadingTransactions } = useCollection<Transacao>(
    React.useMemo(() => collection(firestore, 'db_transactions'), [firestore])
  );
  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(
    React.useMemo(() => collection(firestore, 'db_obras'), [firestore])
  );
  const { data: centrosData, isLoading: isLoadingCentros } = useCollection<CentroDeCusto>(
    React.useMemo(() => collection(firestore, 'db_centrodecusto'), [firestore])
  );
  
  // Reset states when transfer type changes
  React.useEffect(() => {
      setOriginId('');
      setDestinationId('');
      setRowSelection({});
  }, [transferType]);


  const tableData = React.useMemo(() => {
    if (!transactions || !originId) return [];
    
    if (transferType === 'obra') {
        return transactions.filter(t => t.obraId === originId || t.workId === originId);
    } else { // centro_custo
        return transactions.filter(t => t.costCenterId === originId);
    }
  }, [transactions, originId, transferType]);


  const handleSubmit = async () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) {
      toast({ variant: 'destructive', title: 'Nenhum lançamento selecionado' });
      return;
    }
    if (!destinationId) {
      toast({ variant: 'destructive', title: 'Nenhum destino selecionado' });
      return;
    }
    if (originId === destinationId) {
        toast({ variant: 'destructive', title: 'Origem e destino são iguais' });
        return;
    }

    setIsSubmitting(true);
    try {
      const batch = writeBatch(firestore);
      const fieldToUpdate = transferType === 'obra' ? 'workId' : 'costCenterId';
      
      selectedRows.forEach(row => {
        const t = row.original;
        const docRef = doc(firestore, 'db_transactions', t.id);
        const updatePayload: { [key: string]: any } = { [fieldToUpdate]: destinationId };

        // Clear the other field to avoid confusion
        if (transferType === 'obra') {
          updatePayload['costCenterId'] = null;
        } else {
          updatePayload['workId'] = null;
          updatePayload['obraId'] = null;
        }

        batch.update(docRef, updatePayload);
      });

      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: `${selectedRows.length} lançamento(s) foram transferidos.`,
      });
      table.resetRowSelection();
      setDestinationId('');

    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao transferir',
        description: error.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: ColumnDef<Transacao>[] = React.useMemo(() => [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Selecionar todos"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Selecionar linha"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
        accessorKey: 'description',
        header: 'Descrição',
    },
    {
        accessorKey: 'date',
        header: 'Data',
        cell: ({row}) => parseDateString(row.original.date)?.toLocaleDateString('pt-BR') || 'N/A'
    },
    {
        accessorKey: 'amount',
        header: 'Valor',
        cell: ({row}) => (row.original.value ?? row.original.amount ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    },
    {
        accessorKey: 'type',
        header: 'Tipo',
        cell: ({row}) => <Badge variant={String(row.original.type).toLowerCase() === 'revenue' ? 'secondary' : 'outline'}>{String(row.original.type).toLowerCase() === 'revenue' ? 'Receita' : 'Despesa'}</Badge>
    },
  ], []);

  const table = useReactTable({
    data: tableData,
    columns,
    state: {
      sorting,
      globalFilter,
      rowSelection,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const sourceOptions = React.useMemo(() => {
    const data = transferType === 'obra' ? obrasData : centrosData;
    return data?.slice().sort((a, b) => a.name.localeCompare(b.name)) || [];
  }, [transferType, obrasData, centrosData]);

  const sourceSelectOptions = React.useMemo(() => {
    return sourceOptions.map(o => ({ value: o.id, label: o.name }));
  }, [sourceOptions]);

  const destinationOptions = React.useMemo(() => {
      return sourceOptions.filter(o => o.id !== originId);
  }, [sourceOptions, originId]);

  const destinationSelectOptions = React.useMemo(() => {
    return destinationOptions.map(o => ({ value: o.id, label: o.name }));
  }, [destinationOptions]);

  const isLoading = isLoadingTransactions || isLoadingObras || isLoadingCentros;

  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">Transferência de Lançamentos</h1>
            <p className="text-muted-foreground">Mova lançamentos entre Obras ou Centros de Custo.</p>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>1. Selecione a Origem e o Destino</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2">
                    <Label>Tipo de Transferência</Label>
                    <RadioGroup value={transferType} onValueChange={(v) => setTransferType(v as any)} className="flex gap-4 pt-2">
                        <div className="flex items-center space-x-2"><RadioGroupItem value="obra" id="type-obra" /><Label htmlFor="type-obra" className="font-normal">Entre Obras</Label></div>
                        <div className="flex items-center space-x-2"><RadioGroupItem value="centro_custo" id="type-centro" /><Label htmlFor="type-centro" className="font-normal">Entre Centros de Custo</Label></div>
                    </RadioGroup>
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="origin">Origem</Label>
                    <SearchableSelect
                        id="origin"
                        options={sourceSelectOptions}
                        value={originId}
                        onChange={setOriginId}
                        placeholder={`Selecione ${transferType === 'obra' ? 'a obra' : 'o centro de custo'} de origem...`}
                        disabled={isLoading}
                    />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="destination">Destino</Label>
                    <SearchableSelect
                        id="destination"
                        options={destinationSelectOptions}
                        value={destinationId}
                        onChange={setDestinationId}
                        placeholder={`Selecione ${transferType === 'obra' ? 'a obra' : 'o centro de custo'} de destino...`}
                        disabled={isLoading || !originId}
                    />
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>2. Selecione os Lançamentos a Transferir</CardTitle>
                <CardDescription>
                    Use a busca para encontrar e selecionar os lançamentos da origem. {table.getFilteredSelectedRowModel().rows.length} de {table.getCoreRowModel().rows.length} selecionado(s).
                </CardDescription>
                <div className="relative w-full max-w-sm pt-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Buscar por descrição..." value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} className="pl-9" disabled={!originId} />
                </div>
            </CardHeader>
            <CardContent>
                 {(isLoading && originId) ? (
                    <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
                 ) : (
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                {table.getHeaderGroups().map(headerGroup => (
                                    <TableRow key={headerGroup.id}>
                                        {headerGroup.headers.map(header => (
                                            <TableHead key={header.id}>
                                                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableHeader>
                            <TableBody>
                                {table.getRowModel().rows.length > 0 ? (
                                    table.getRowModel().rows.map(row => (
                                        <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                                            {row.getVisibleCells().map(cell => (
                                                <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={columns.length} className="h-24 text-center">{originId ? "Nenhum lançamento encontrado para esta origem." : "Selecione uma origem para ver os lançamentos."}</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                 )}
                 <div className="pt-4"><DataTablePagination table={table} subject="lançamento" /></div>
            </CardContent>
        </Card>

        <div className="flex justify-end">
            <Button size="lg" onClick={handleSubmit} disabled={isSubmitting || !originId || !destinationId || table.getFilteredSelectedRowModel().rows.length === 0}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRightLeft className="mr-2 h-4 w-4" />}
                Transferir Lançamentos
            </Button>
        </div>
    </div>
  );
}
