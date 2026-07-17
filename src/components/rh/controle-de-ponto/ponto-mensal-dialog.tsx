'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Pessoa, Ponto, JornadaDeTrabalho } from '@/lib/types';
import { useCollection, useFirestore } from '@/firebase';
import { collection, query, where, doc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { format, startOfMonth, endOfMonth, addMonths, subMonths, eachDayOfInterval, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Loader2, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { parseDateString } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';
import { CreateEditJornadaDialog } from '../jornadas-de-trabalho/create-edit-jornada-dialog';
import { SearchableSelect } from '@/components/ui/searchable-select';


interface PontoMensalDialogProps {
  employee: Pessoa;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const calcularHorasTrabalhadas = (ponto: Partial<Ponto>): string => {
    const { entrada, saidaAlmoco, retornoAlmoco, saida } = ponto;
    if (!entrada || !saida) return '--';

    const parseTime = (timeStr: string | undefined): number | null => {
        if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return null;
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    };

    let totalMinutes = 0;
    const entradaMin = parseTime(entrada);
    const saidaMin = parseTime(saida);

    if (entradaMin === null || saidaMin === null) return '--';

    if (saidaAlmoco && retornoAlmoco && saidaAlmoco.trim() !== '' && retornoAlmoco.trim() !== '') {
        const saidaAlmocoMin = parseTime(saidaAlmoco);
        const retornoAlmocoMin = parseTime(retornoAlmoco);
        if (saidaAlmocoMin !== null && retornoAlmocoMin !== null) {
            totalMinutes = (saidaAlmocoMin - entradaMin) + (saidaMin - retornoAlmocoMin);
        } else {
            totalMinutes = saidaMin - entradaMin;
        }
    } else {
        totalMinutes = saidaMin - entradaMin;
    }

    if (totalMinutes < 0) totalMinutes = 0;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

export function PontoMensalDialog({ employee, open, onOpenChange }: PontoMensalDialogProps) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [currentMonth, setCurrentMonth] = React.useState<Date | null>(null);
    const [editableData, setEditableData] = React.useState<Record<string, Partial<Ponto>>>({});
    const [saving, setSaving] = React.useState<Record<string, boolean>>({});
    const [isJornadaDialogOpen, setIsJornadaDialogOpen] = React.useState(false);


    const jornadasQuery = React.useMemo(() => collection(firestore, 'db_jornadas_trabalho'), [firestore]);
    const { data: todasJornadas, isLoading: isLoadingJornadas } = useCollection<JornadaDeTrabalho>(jornadasQuery);

    const [selectedJornadaId, setSelectedJornadaId] = React.useState<string | undefined>(employee.jornadaId);

    const jornadaOptions = React.useMemo(() => {
        if (!todasJornadas) return [];
        return todasJornadas.map(j => ({ value: j.id, label: j.name }));
    }, [todasJornadas]);


    React.useEffect(() => {
        if (open) {
            setSelectedJornadaId(employee.jornadaId);
            setCurrentMonth(new Date());
        }
    }, [employee.jornadaId, open]);

    const jornada = React.useMemo(() => {
        if (!todasJornadas || !selectedJornadaId) return null;
        return todasJornadas.find(j => j.id === selectedJornadaId) ?? null;
    }, [todasJornadas, selectedJornadaId]);

    const pontosQuery = React.useMemo(() => {
        return query(
            collection(firestore, 'db_ponto'),
            where('funcionarioId', '==', employee.id)
        );
    }, [firestore, employee.id]);

    const { data: allPontosDoFuncionario, isLoading: isLoadingPontos } = useCollection<Ponto>(pontosQuery);

    const handleJornadaChange = async (newJornadaId: string) => {
        if (!newJornadaId || newJornadaId === selectedJornadaId) return;

        const oldJornadaId = selectedJornadaId;
        setSelectedJornadaId(newJornadaId); // Optimistic update

        try {
            const employeeRef = doc(firestore, 'db_pessoas', employee.id);
            await updateDoc(employeeRef, { jornadaId: newJornadaId });
            toast({
                title: 'Sucesso!',
                description: `Jornada de ${employee.name} atualizada.`,
            });
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: 'Erro ao atualizar jornada',
                description: error.message,
            });
            setSelectedJornadaId(oldJornadaId); // Revert on error
        }
    };


    const daysInMonth = React.useMemo(() => {
        if (!currentMonth) return [];
        const start = startOfMonth(currentMonth);
        const end = endOfMonth(currentMonth);
        return eachDayOfInterval({ start, end });
    }, [currentMonth]);

    const pontosDoMesMap = React.useMemo(() => {
        if (!allPontosDoFuncionario || !currentMonth) return new Map<string, Ponto>();
        
        const start = startOfMonth(currentMonth);
        const end = endOfMonth(currentMonth);

        const map = new Map<string, Ponto>();
        allPontosDoFuncionario.forEach(ponto => {
            const pontoDate = parseDateString(ponto.date);
            if (pontoDate && pontoDate >= start && pontoDate <= end) {
                const dateKey = format(pontoDate, 'yyyy-MM-dd');
                map.set(dateKey, ponto);
            }
        });
        return map;
    }, [allPontosDoFuncionario, currentMonth]);
    
    React.useEffect(() => {
        if (isLoadingPontos || isLoadingJornadas) {
            setEditableData({});
            return;
        }

        const data: Record<string, Partial<Ponto>> = {};
        daysInMonth.forEach(day => {
            const dateKey = format(day, 'yyyy-MM-dd');
            const pontoExistente = pontosDoMesMap.get(dateKey);

            if (pontoExistente) {
                data[dateKey] = pontoExistente;
            } else {
                const dayOfWeek = getDay(day);
                const isWorkingDay = jornada?.diasDeTrabalho?.includes(dayOfWeek) ?? false;

                if (isWorkingDay && jornada) {
                    data[dateKey] = {
                        entrada: jornada.entrada || '',
                        saidaAlmoco: jornada.saidaAlmoco || '',
                        retornoAlmoco: jornada.retornoAlmoco || '',
                        saida: jornada.saida || '',
                    };
                } else {
                    data[dateKey] = {};
                }
            }
        });
        setEditableData(data);
    }, [daysInMonth, pontosDoMesMap, jornada, isLoadingPontos, isLoadingJornadas]);


    const handleInputChange = (dateKey: string, field: keyof Ponto, value: string) => {
        setEditableData(prev => ({
            ...prev,
            [dateKey]: {
                ...prev[dateKey],
                [field]: value,
            },
        }));
    };

    const handleSavePonto = async (dateKey: string) => {
        const pontoData = editableData[dateKey];

        const hasValues = pontoData && Object.values(pontoData).some(val => val !== '' && val !== null && val !== undefined);
        if (!hasValues) return; // Don't save empty records

        setSaving(prev => ({...prev, [dateKey]: true }));
        try {
            const existingPonto = pontosDoMesMap.get(dateKey);
            const docRef = existingPonto
                ? doc(firestore, 'db_ponto', existingPonto.id)
                : doc(collection(firestore, 'db_ponto'));

            const dataToSave: Partial<Ponto> = {
                ...pontoData,
                funcionarioId: employee.id,
                date: dateKey,
            };

            if (!existingPonto) {
                (dataToSave as any).createdAt = serverTimestamp();
            } else {
                (dataToSave as any).updatedAt = serverTimestamp();
            }

            delete (dataToSave as any).id;

            await setDoc(docRef, dataToSave, { merge: true });
            
        } catch(error: any) {
            toast({ variant: 'destructive', title: 'Erro ao salvar', description: error.message });
        } finally {
            setSaving(prev => ({...prev, [dateKey]: false }));
        }
    }

    const isLoading = isLoadingPontos || isLoadingJornadas;

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="w-[90vw] h-[90vh] max-w-[90vw] p-0 flex flex-col">
                    <DialogHeader className="p-6 pb-4 border-b">
                        <DialogTitle className="font-headline text-2xl">Controle de Ponto: {employee.name}</DialogTitle>
                        <DialogDescription>
                            Jornada: {jornada?.name || 'Não definida'}. Edite os horários diretamente na tabela. As alterações são salvas automaticamente.
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="flex-1 flex flex-col min-h-0 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => currentMonth && setCurrentMonth(subMonths(currentMonth, 1))} disabled={!currentMonth}>
                                    <ChevronLeft className="h-4 w-4" />
                                </Button>
                                <span className="w-48 text-center font-semibold text-lg">{currentMonth ? format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR }) : '...'}</span>
                                <Button variant="outline" size="icon" onClick={() => currentMonth && setCurrentMonth(addMonths(currentMonth, 1))} disabled={!currentMonth}>
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                            </div>
                             <div className="space-y-2">
                               <Label>Jornada de Trabalho</Label>
                               <div className="flex items-center gap-2">
                                   <SearchableSelect
                                        id="jornada-select-ponto"
                                        options={jornadaOptions}
                                        value={selectedJornadaId}
                                        onChange={handleJornadaChange}
                                        placeholder="Selecione uma jornada..."
                                        className="w-[250px]"
                                    />
                                   <Button type="button" variant="outline" size="icon" onClick={() => setIsJornadaDialogOpen(true)}>
                                       <Plus className="h-4 w-4" />
                                   </Button>
                               </div>
                            </div>
                        </div>

                        <ScrollArea className="flex-1">
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[110px]">Data</TableHead>
                                            <TableHead className="w-[120px]">Dia</TableHead>
                                            <TableHead className="w-[110px]">Entrada</TableHead>
                                            <TableHead className="w-[110px]">Saída Almoço</TableHead>
                                            <TableHead className="w-[110px]">Retorno Almoço</TableHead>
                                            <TableHead className="w-[110px]">Saída</TableHead>
                                            <TableHead className="w-[100px]">Horas</TableHead>
                                            <TableHead>Observações</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isLoading && (
                                            <TableRow>
                                                <TableCell colSpan={8} className="h-48 text-center">
                                                    <Loader2 className="h-8 w-8 animate-spin mx-auto" />
                                                </TableCell>
                                            </TableRow>
                                        )}
                                        {!isLoading && daysInMonth.map(day => {
                                            const dateKey = format(day, 'yyyy-MM-dd');
                                            const pontoDoDia = editableData[dateKey] || {};
                                            const dayOfWeek = getDay(day);
                                            const isWorkingDay = jornada?.diasDeTrabalho?.includes(dayOfWeek) ?? false;
                                            
                                            return (
                                                <TableRow key={dateKey} className={cn(!isWorkingDay && "bg-muted/50 text-muted-foreground", saving[dateKey] && "bg-yellow-100")}>
                                                    <TableCell className="font-medium">{format(day, 'dd/MM/yy')}</TableCell>
                                                    <TableCell className="capitalize">{format(day, 'EEE', { locale: ptBR })}.</TableCell>
                                                    <TableCell><Input type="time" className="h-8" value={pontoDoDia.entrada || ''} onChange={e => handleInputChange(dateKey, 'entrada', e.target.value)} onBlur={() => handleSavePonto(dateKey)} disabled={!isWorkingDay} /></TableCell>
                                                    <TableCell><Input type="time" className="h-8" value={pontoDoDia.saidaAlmoco || ''} onChange={e => handleInputChange(dateKey, 'saidaAlmoco', e.target.value)} onBlur={() => handleSavePonto(dateKey)} disabled={!isWorkingDay} /></TableCell>
                                                    <TableCell><Input type="time" className="h-8" value={pontoDoDia.retornoAlmoco || ''} onChange={e => handleInputChange(dateKey, 'retornoAlmoco', e.target.value)} onBlur={() => handleSavePonto(dateKey)} disabled={!isWorkingDay} /></TableCell>
                                                    <TableCell><Input type="time" className="h-8" value={pontoDoDia.saida || ''} onChange={e => handleInputChange(dateKey, 'saida', e.target.value)} onBlur={() => handleSavePonto(dateKey)} disabled={!isWorkingDay} /></TableCell>
                                                    <TableCell className="font-mono">{calcularHorasTrabalhadas(pontoDoDia)}</TableCell>
                                                    <TableCell><Input className="h-8" value={pontoDoDia.observacoes || ''} onChange={e => handleInputChange(dateKey, 'observacoes', e.target.value)} onBlur={() => handleSavePonto(dateKey)} disabled={!isWorkingDay} /></TableCell>
                                                </TableRow>
                                            );
                                        })}
                                        {!isLoading && daysInMonth.length === 0 && (
                                            <TableRow>
                                                <TableCell colSpan={8} className="h-48 text-center">
                                                    Nenhum registro de ponto para este mês.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </ScrollArea>
                    </div>
                </DialogContent>
            </Dialog>
            <CreateEditJornadaDialog
                open={isJornadaDialogOpen}
                onOpenChange={setIsJornadaDialogOpen}
            />
        </>
    );
}
