'use client';

import * as React from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Transacao } from '@/lib/types';
import { parseDateString } from '@/lib/utils';
import { isBefore, isToday, startOfDay } from 'date-fns';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, AlertTriangle, ArrowDownCircle, ArrowUpCircle, Wallet } from 'lucide-react';
import { Button } from '../ui/button';
import Link from 'next/link';

export function FinancialAlerts() {
  const firestore = useFirestore();
  const transactionsQuery = React.useMemo(() => 
    query(collection(firestore, 'db_transactions'), where('status', 'in', ['pending', 'PENDING'])), 
  [firestore]);
  
  const { data: transactions, isLoading } = useCollection<Transacao>(transactionsQuery);

  const alerts = React.useMemo(() => {
    if (!transactions) return { 
      overdueExpenses: [], 
      overdueRevenues: [], 
      todayExpenses: [], 
      todayRevenues: [] 
    };

    const today = startOfDay(new Date());
    const overdueExpenses: Transacao[] = [];
    const overdueRevenues: Transacao[] = [];
    const todayExpenses: Transacao[] = [];
    const todayRevenues: Transacao[] = [];

    transactions.forEach(t => {
      const date = parseDateString(t.date || t.dueDate);
      if (!date) return;

      const dateOnly = startOfDay(date);
      const isExpense = String(t.type).toLowerCase() === 'expense';

      if (isBefore(dateOnly, today)) {
        if (isExpense) overdueExpenses.push(t);
        else overdueRevenues.push(t);
      } else if (isToday(dateOnly)) {
        if (isExpense) todayExpenses.push(t);
        else todayRevenues.push(t);
      }
    });

    return { overdueExpenses, overdueRevenues, todayExpenses, todayRevenues };
  }, [transactions]);

  if (isLoading) return null;

  const hasAlerts = Object.values(alerts).some(arr => arr.length > 0);
  if (!hasAlerts) return null;

  const totalOverdueExpenses = alerts.overdueExpenses.reduce((sum, t) => sum + (t.value || t.amount || 0), 0);
  const totalOverdueRevenues = alerts.overdueRevenues.reduce((sum, t) => sum + (t.value || t.amount || 0), 0);
  const totalTodayExpenses = alerts.todayExpenses.reduce((sum, t) => sum + (t.value || t.amount || 0), 0);
  const totalTodayRevenues = alerts.todayRevenues.reduce((sum, t) => sum + (t.value || t.amount || 0), 0);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold font-headline flex items-center gap-2">
        <AlertCircle className="h-5 w-5 text-destructive" />
        Atenção Necessária
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* PAGAMENTOS VENCIDOS */}
        {alerts.overdueExpenses.length > 0 && (
          <Alert variant="destructive" className="bg-destructive/5 border-destructive/20 h-full flex flex-col justify-between">
            <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-1" />
                <div className="flex-1">
                    <AlertTitle className="font-bold text-xs uppercase tracking-wider">Pagamentos Vencidos</AlertTitle>
                    <AlertDescription className="mt-2">
                        <div className="text-xl font-black">{totalOverdueExpenses.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                        <p className="text-[10px] opacity-80 font-medium">{alerts.overdueExpenses.length} títulos em atraso</p>
                    </AlertDescription>
                </div>
            </div>
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-destructive font-bold self-end mt-2">
              <Link href="/dashboard/financeiro/contas-a-pagar">Resolver agora</Link>
            </Button>
          </Alert>
        )}

        {/* RECEBIMENTOS VENCIDOS */}
        {alerts.overdueRevenues.length > 0 && (
          <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-900 h-full flex flex-col justify-between">
            <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-1 text-amber-600" />
                <div className="flex-1">
                    <AlertTitle className="font-bold text-xs uppercase tracking-wider text-amber-800 dark:text-amber-300">Recebimentos Atrasados</AlertTitle>
                    <AlertDescription className="mt-2">
                        <div className="text-xl font-black text-amber-700 dark:text-amber-400">{totalOverdueRevenues.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                        <p className="text-[10px] opacity-80 font-medium text-amber-600">{alerts.overdueRevenues.length} clientes inadimplentes</p>
                    </AlertDescription>
                </div>
            </div>
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-amber-700 dark:text-amber-400 font-bold self-end mt-2">
              <Link href="/dashboard/financeiro/contas-a-receber">Cobrar agora</Link>
            </Button>
          </Alert>
        )}

        {/* VENCEM HOJE (PAGAR) */}
        {alerts.todayExpenses.length > 0 && (
          <Alert className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-900 h-full flex flex-col justify-between">
            <div className="flex items-start gap-2">
                <ArrowDownCircle className="h-4 w-4 mt-1 text-blue-600 dark:text-blue-400" />
                <div className="flex-1">
                    <AlertTitle className="font-bold text-xs uppercase tracking-wider text-blue-800 dark:text-blue-300">Contas a Pagar (Hoje)</AlertTitle>
                    <AlertDescription className="mt-2">
                        <div className="text-xl font-black text-blue-700 dark:text-blue-400">{totalTodayExpenses.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                        <p className="text-[10px] opacity-80 font-medium text-blue-600">{alerts.todayExpenses.length} compromissos hoje</p>
                    </AlertDescription>
                </div>
            </div>
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-blue-700 dark:text-blue-400 font-bold self-end mt-2">
              <Link href="/dashboard/financeiro/contas-a-pagar">Ver detalhes</Link>
            </Button>
          </Alert>
        )}

        {/* VENCEM HOJE (RECEBER) */}
        {alerts.todayRevenues.length > 0 && (
          <Alert className="bg-emerald-50 border-emerald-200 dark:bg-emerald-950 dark:border-emerald-900 h-full flex flex-col justify-between">
            <div className="flex items-start gap-2">
                <ArrowUpCircle className="h-4 w-4 mt-1 text-emerald-600 dark:text-emerald-400" />
                <div className="flex-1">
                    <AlertTitle className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Previsão Recebimento (Hoje)</AlertTitle>
                    <AlertDescription className="mt-2">
                        <div className="text-xl font-black text-emerald-700 dark:text-emerald-400">{totalTodayRevenues.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
                        <p className="text-[10px] opacity-80 font-medium text-emerald-600">{alerts.todayRevenues.length} entradas previstas</p>
                    </AlertDescription>
                </div>
            </div>
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-emerald-700 dark:text-emerald-400 font-bold self-end mt-2">
              <Link href="/dashboard/financeiro/contas-a-receber">Ver detalhes</Link>
            </Button>
          </Alert>
        )}
      </div>
    </div>
  );
}
