'use client';

import * as React from 'react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { UserNav } from './user-nav';
import { Bell, AlertTriangle, Info, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Transacao } from '@/lib/types';
import { parseDateString, cn } from '@/lib/utils';
import { isBefore, isToday, startOfDay } from 'date-fns';
import Link from 'next/link';
import { ScrollArea } from '../ui/scroll-area';

export function Header() {
  const firestore = useFirestore();
  const transactionsQuery = React.useMemo(() => 
    query(collection(firestore, 'db_transactions'), where('status', 'in', ['pending', 'PENDING'])), 
  [firestore]);
  
  const { data: transactions } = useCollection<Transacao>(transactionsQuery);

  const alerts = React.useMemo(() => {
    if (!transactions) return { overdue: [], dueToday: [] };

    const today = startOfDay(new Date());
    const overdue: Transacao[] = [];
    const dueToday: Transacao[] = [];

    transactions.forEach(t => {
      const date = parseDateString(t.date || t.dueDate);
      if (!date) return;

      const dateOnly = startOfDay(date);

      if (isBefore(dateOnly, today)) {
        overdue.push(t);
      } else if (isToday(dateOnly)) {
        dueToday.push(t);
      }
    });

    return { overdue, dueToday };
  }, [transactions]);

  const totalAlerts = alerts.overdue.length + alerts.dueToday.length;

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6">
      <SidebarTrigger />
      <div className="relative ml-auto flex items-center gap-4">
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full">
              <Bell className="h-5 w-5" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-white ring-2 ring-background">
                  {totalAlerts}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80" align="end">
            <DropdownMenuLabel className="font-headline font-bold">Alertas Financeiros</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <ScrollArea className="max-h-[400px]">
              <div className="flex flex-col gap-1 p-1">
                {totalAlerts === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                    <Info className="h-8 w-8 mb-2 opacity-20" />
                    <p className="text-xs">Nenhum alerta pendente.</p>
                  </div>
                ) : (
                  <>
                    {/* VENCIDOS */}
                    {alerts.overdue.map(t => {
                      const isRevenue = String(t.type).toLowerCase() === 'revenue';
                      return (
                        <DropdownMenuItem key={t.id} asChild>
                          <Link href={isRevenue ? "/dashboard/financeiro/contas-a-receber" : "/dashboard/financeiro/contas-a-pagar"} className="flex items-start gap-3 p-3 cursor-pointer">
                            <div className={cn("mt-1 p-1.5 rounded-full", isRevenue ? "bg-amber-100" : "bg-destructive/10")}>
                              <AlertTriangle className={cn("h-4 w-4", isRevenue ? "text-amber-600" : "text-destructive")} />
                            </div>
                            <div className="flex-1 space-y-1">
                              <p className="text-sm font-semibold leading-none truncate">
                                {isRevenue ? 'Recebimento' : 'Pagamento'} Atrasado
                              </p>
                              <p className="text-xs font-medium text-slate-700">{t.description}</p>
                              <p className="text-xs text-muted-foreground">Valor: {(t.value || t.amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                            </div>
                          </Link>
                        </DropdownMenuItem>
                      )
                    })}
                    {/* HOJE */}
                    {alerts.dueToday.map(t => {
                      const isRevenue = String(t.type).toLowerCase() === 'revenue';
                      return (
                        <DropdownMenuItem key={t.id} asChild>
                          <Link href={isRevenue ? "/dashboard/financeiro/contas-a-receber" : "/dashboard/financeiro/contas-a-pagar"} className="flex items-start gap-3 p-3 cursor-pointer">
                            <div className={cn("mt-1 p-1.5 rounded-full", isRevenue ? "bg-emerald-100" : "bg-blue-100 dark:bg-blue-900")}>
                              {isRevenue ? <ArrowUpCircle className="h-4 w-4 text-emerald-600" /> : <ArrowDownCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                            </div>
                            <div className="flex-1 space-y-1">
                              <p className="text-sm font-semibold leading-none">
                                Vence hoje ({isRevenue ? 'Receita' : 'Despesa'})
                              </p>
                              <p className="text-xs font-medium text-slate-700">{t.description}</p>
                              <p className="text-xs text-muted-foreground">Valor: {(t.value || t.amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                            </div>
                          </Link>
                        </DropdownMenuItem>
                      )
                    })}
                  </>
                )}
              </div>
            </ScrollArea>
            {totalAlerts > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/dashboard/financeiro/extrato" className="w-full text-center text-xs font-bold text-primary py-2">
                    Ver todos os lançamentos
                  </Link>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <UserNav />
      </div>
    </header>
  );
}
