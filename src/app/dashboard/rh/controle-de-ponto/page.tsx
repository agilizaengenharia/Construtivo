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
} from '@tanstack/react-table';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Card,
    CardContent,
    CardHeader,
} from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCollection, useFirestore } from '@/firebase';
import type { Pessoa } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { Loader2, Search, ChevronsUpDown, Clock } from 'lucide-react';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { PontoMensalDialog } from '@/components/rh/controle-de-ponto/ponto-mensal-dialog';
import { Badge } from '@/components/ui/badge';


export default function ControleDePontoPage() {
    const firestore = useFirestore();
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const [selectedEmployee, setSelectedEmployee] = React.useState<Pessoa | null>(null);

    const funcionariosQuery = React.useMemo(() => query(collection(firestore, 'db_pessoas'), where('isFuncionario', '==', true)), [firestore]);
    const { data: funcionariosData, isLoading: isLoadingFuncionarios } = useCollection<Pessoa>(funcionariosQuery);

    const data = React.useMemo(() => funcionariosData || [], [funcionariosData]);

    const columns: ColumnDef<Pessoa>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => (
                <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
                    Nome do Funcionário
                    <ChevronsUpDown className="ml-2 h-4 w-4" />
                </Button>
            ),
             cell: ({ row }) => <div className="pl-4 font-medium">{row.getValue('name')}</div>,
        },
        {
            accessorKey: 'role',
            header: 'Cargo',
            cell: ({ row }) => row.original.role || 'N/A',
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => {
                const status = row.original.status || 'Ativo';
                return <Badge variant={status === 'Ativo' ? 'secondary' : 'outline'}>{status}</Badge>;
            },
        },
        {
            id: 'actions',
            cell: ({ row }) => (
                <div className="text-right">
                    <Button variant="outline" size="sm" onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEmployee(row.original);
                    }}>
                        <Clock className="mr-2 h-4 w-4" />
                        Ver Ponto
                    </Button>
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
    
    return (
        <>
            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-bold font-headline">Controle de Ponto</h1>
                    <p className="text-muted-foreground">Selecione um funcionário para gerenciar os registros de ponto.</p>
                </div>
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div className="relative w-full max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar por funcionário..."
                                    className="pl-9"
                                    value={globalFilter}
                                    onChange={(e) => setGlobalFilter(e.target.value)}
                                />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {isLoadingFuncionarios ? (
                            <div className="flex h-64 items-center justify-center">
                                <Loader2 className="h-8 w-8 animate-spin" />
                            </div>
                        ) : (
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        {table.getHeaderGroups().map(headerGroup => (
                                            <TableRow key={headerGroup.id}>
                                                {headerGroup.headers.map(header => (
                                                    <TableHead key={header.id}>
                                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                                    </TableHead>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableHeader>
                                    <TableBody>
                                        {table.getRowModel().rows.length > 0 ? (
                                            table.getRowModel().rows.map(row => (
                                                <TableRow 
                                                    key={row.id}
                                                    onClick={() => setSelectedEmployee(row.original)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            setSelectedEmployee(row.original)
                                                        }
                                                    }}
                                                    tabIndex={0}
                                                    className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-sm"
                                                >
                                                    {row.getVisibleCells().map(cell => (
                                                        <TableCell key={cell.id} onClick={(e) => { if (cell.column.id === 'actions') e.stopPropagation() }}>
                                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={columns.length} className="h-24 text-center">
                                                    Nenhum funcionário encontrado. Cadastre um na tela de RH.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                        <div className="pt-4">
                          <DataTablePagination table={table} subject="funcionário" />
                        </div>
                    </CardContent>
                </Card>
            </div>
            
            {selectedEmployee && (
                <PontoMensalDialog
                    employee={selectedEmployee}
                    open={!!selectedEmployee}
                    onOpenChange={(open) => {
                        if (!open) {
                            setSelectedEmployee(null);
                        }
                    }}
                />
            )}
        </>
    );
}
