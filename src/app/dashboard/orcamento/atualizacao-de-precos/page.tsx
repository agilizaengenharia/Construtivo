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
  RowSelectionState,
} from '@tanstack/react-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useCollection, useFirestore } from '@/firebase';
import type { Insumo } from '@/lib/types';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Search, Percent, Sparkles, ChevronsUpDown, History } from 'lucide-react';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

export default function AtualizacaoDePrecosPage() {
  const { toast } = useToast();
  const firestore = useFirestore();

  // Data fetching
  const insumosQuery = React.useMemo(() => collection(firestore, 'db_insumos'), [firestore]);
  const { data: insumosData, isLoading } = useCollection<Insumo>(insumosQuery);

  // Table state
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  // Form state
  const [percentual, setPercentual] = React.useState('');
  const [isApplying, setIsApplying] = React.useState(false);
  const [isSuggesting, setIsSuggesting] = React.useState(false);

  const tableData = React.useMemo(() => insumosData || [], [insumosData]);

  const handleApplyAjuste = async () => {
    const percentValue = parseFloat(percentual.replace(',', '.'));
    if (isNaN(percentValue)) {
      toast({ variant: 'destructive', title: 'Valor inválido', description: 'Por favor, insira um número válido para o acréscimo.' });
      return;
    }
    
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) {
      toast({ variant: 'destructive', title: 'Nenhum insumo selecionado', description: 'Selecione pelo menos um insumo para aplicar o ajuste.' });
      return;
    }
    
    setIsApplying(true);
    try {
        const batch = writeBatch(firestore);
        selectedRows.forEach(row => {
            const insumo = row.original;
            const currentPrice = insumo.referencePrice || 0;
            const newPrice = currentPrice * (1 + percentValue / 100);
            const insumoRef = doc(firestore, 'db_insumos', insumo.id);
            batch.update(insumoRef, { referencePrice: newPrice });
        });
        await batch.commit();

        toast({ title: 'Sucesso!', description: `${selectedRows.length} insumo(s) tiveram seus preços atualizados.` });
        table.resetRowSelection();
        setPercentual('');

    } catch (error: any) {
        toast({ variant: 'destructive', title: 'Erro ao aplicar ajuste', description: error.message });
    } finally {
        setIsApplying(false);
    }
  };
  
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
      accessorKey: 'unit',
      header: 'Unidade',
      cell: ({ row }) => <div className="text-center">{row.original.unit}</div>,
    },
    {
      accessorKey: 'category',
      header: 'Categoria',
      cell: ({ row }) => <div>{row.original.category}</div>,
    },
    {
      accessorKey: 'referencePrice',
      header: ({ column }) => (
        <div className="text-right">
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Preço de Referência
            <ChevronsUpDown className="ml-2 h-4 w-4" />
          </Button>
        </div>
      ),
      cell: ({ row }) => {
        const amount = row.original.referencePrice || 0;
        const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
        return (
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" size="icon" className="h-6 w-6"><History className="h-3 w-3 text-muted-foreground"/></Button>
            <Button variant="ghost" size="icon" className="h-6 w-6"><Sparkles className="h-3 w-3 text-muted-foreground"/></Button>
            <div className="font-medium text-right w-24">{formatted}</div>
          </div>
        );
      },
    },
  ];

  const table = useReactTable({
    data: tableData,
    columns,
    state: {
      sorting,
      rowSelection,
      globalFilter,
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableRowSelection: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Atualização de Preços</h1>
        <p className="text-muted-foreground">Mantenha os preços de referência dos seus insumos sempre atualizados.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Ajuste em Lote</CardTitle>
            <CardDescription>Aplique um acréscimo percentual aos insumos selecionados.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="percentual">Acréscimo Percentual (%)</Label>
              <div className="flex gap-2">
                <Input
                  id="percentual"
                  placeholder="Ex: 5.5 para 5,5%"
                  value={percentual}
                  onChange={(e) => setPercentual(e.target.value)}
                  disabled={isApplying}
                />
                <Button onClick={handleApplyAjuste} disabled={isApplying || table.getFilteredSelectedRowModel().rows.length === 0}>
                  {isApplying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Percent className="mr-2 h-4 w-4" />}
                  Aplicar
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Atualização com IA</CardTitle>
            <CardDescription>Deixe a IA buscar os melhores preços para os itens selecionados.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Localização (Opcional)</Label>
                  <Select disabled={isSuggesting}>
                    <SelectTrigger>
                      <SelectValue placeholder="Estado" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* TODO: Add states */}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                   <Label>&nbsp;</Label>
                  <Input placeholder="Cidade" disabled={isSuggesting}/>
                </div>
              </div>
              <Button className="w-full" disabled={isSuggesting || table.getFilteredSelectedRowModel().rows.length === 0}>
                {isSuggesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Sugerir Preços com IA
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
                <CardTitle>Base de Insumos</CardTitle>
                <CardDescription>
                    {table.getFilteredSelectedRowModel().rows.length} de {table.getCoreRowModel().rows.length} linha(s) selecionadas.
                </CardDescription>
            </div>
             <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Buscar por nome..."
                    className="pl-9"
                    value={globalFilter}
                    onChange={(e) => setGlobalFilter(e.target.value)}
                />
            </div>
          </div>
        </CardHeader>
        <CardContent>
            {isLoading ? (
                 <div className="flex h-64 w-full items-center justify-center">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
            ) : (
                <>
                <div className="rounded-md border">
                    <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                        <TableRow key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                            <TableHead key={header.id}>
                                {header.isPlaceholder
                                ? null
                                : flexRender(header.column.columnDef.header, header.getContext())}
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
                                <TableCell key={cell.id}>
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </TableCell>
                            ))}
                            </TableRow>
                        ))
                        ) : (
                        <TableRow>
                            <TableCell colSpan={columns.length} className="h-24 text-center">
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
                </>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
