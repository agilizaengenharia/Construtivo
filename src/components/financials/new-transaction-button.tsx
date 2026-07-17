'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Plus, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { AddTransactionDialog } from './add-transaction-dialog';
import { useState } from 'react';

export function NewTransactionButton() {
    const [dialogType, setDialogType] = useState<'revenue' | 'expense' | null>(null);

    const handleOpen = (type: 'revenue' | 'expense') => {
        setDialogType(type);
    }

    const onOpenChange = (isOpen: boolean) => {
        if (!isOpen) {
            setDialogType(null);
        }
    }

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button>
                        <Plus className="mr-2 h-4 w-4" /> Nova Transação
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onSelect={() => handleOpen('revenue')}>
                        <ArrowUpCircle className="mr-2 h-4 w-4 text-green-500" />
                        <span>Nova Receita</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleOpen('expense')}>
                        <ArrowDownCircle className="mr-2 h-4 w-4 text-red-500" />
                        <span>Nova Despesa</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {dialogType && (
                 <AddTransactionDialog
                    type={dialogType}
                    open={!!dialogType}
                    onOpenChange={onOpenChange}
                />
            )}
        </>
    );
}
