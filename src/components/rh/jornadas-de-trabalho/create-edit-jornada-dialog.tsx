'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFirestore } from '@/firebase';
import { collection, doc, writeBatch, getDoc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { JornadaDeTrabalho } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';

const jornadaSchema = z.object({
  name: z.string().min(2, { message: 'O nome da jornada é obrigatório.' }),
  entrada: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: "Formato de hora inválido (HH:mm)." }),
  saidaAlmoco: z.string().optional(),
  retornoAlmoco: z.string().optional(),
  saida: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: "Formato de hora inválido (HH:mm)." }),
  diasDeTrabalho: z.array(z.number()).min(1, "Selecione pelo menos um dia de trabalho."),
});

type JornadaFormData = z.infer<typeof jornadaSchema>;

const weekdays = [
    { id: 1, label: "Seg" },
    { id: 2, label: "Ter" },
    { id: 3, label: "Qua" },
    { id: 4, label: "Qui" },
    { id: 5, label: "Sex" },
    { id: 6, label: "Sáb" },
    { id: 0, label: "Dom" },
];

interface CreateEditJornadaDialogProps {
  jornadaId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateEditJornadaDialog({ jornadaId, open, onOpenChange }: CreateEditJornadaDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const isEditMode = !!jornadaId;
  const [isLoadingData, setIsLoadingData] = useState(false);

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset, watch } = useForm<JornadaFormData>({
    resolver: zodResolver(jornadaSchema),
    defaultValues: {
      diasDeTrabalho: [1, 2, 3, 4, 5], // Default Mon-Fri
    }
  });
  
  const { entrada, saidaAlmoco, retornoAlmoco, saida } = watch();

  const dailyHours = useMemo(() => {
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
  }, [entrada, saida, saidaAlmoco, retornoAlmoco]);

  const weeklyHours = dailyHours * (watch('diasDeTrabalho')?.length || 0);


  useEffect(() => {
    if (open) {
      if (isEditMode && jornadaId) {
        const fetchJornada = async () => {
          setIsLoadingData(true);
          try {
            const docRef = doc(firestore, 'db_jornadas_trabalho', jornadaId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              const fetchedData = docSnap.data() as JornadaDeTrabalho;
              reset({
                ...fetchedData,
                diasDeTrabalho: fetchedData.diasDeTrabalho || [1, 2, 3, 4, 5],
              });
            } else {
              toast({ variant: "destructive", title: "Erro", description: "Jornada não encontrada." });
              onOpenChange(false);
            }
          } catch (error) {
            toast({ variant: "destructive", title: "Erro ao carregar dados", description: "Não foi possível carregar a jornada." });
            onOpenChange(false);
          } finally {
            setIsLoadingData(false);
          }
        };
        fetchJornada();
      } else {
        reset({ name: '', entrada: '08:00', saidaAlmoco: '12:00', retornoAlmoco: '13:00', saida: '18:00', diasDeTrabalho: [1, 2, 3, 4, 5] });
      }
    }
  }, [open, isEditMode, jornadaId, firestore, onOpenChange, reset, toast]);

  const onSubmit = async (data: JornadaFormData) => {
    try {
      const payload: { [key: string]: any } = { ...data };

      Object.keys(payload).forEach(key => {
        if (payload[key as keyof typeof payload] === undefined) {
          delete payload[key as keyof typeof payload];
        }
      });

      const batch = writeBatch(firestore);
      
      if (isEditMode && jornadaId) {
        const docRef = doc(firestore, 'db_jornadas_trabalho', jornadaId);
        batch.update(docRef, payload);
        toast({ title: 'Sucesso!', description: 'Jornada de trabalho atualizada com sucesso!' });
      } else {
        const newDocRef = doc(collection(firestore, 'db_jornadas_trabalho'));
        batch.set(newDocRef, payload);
        toast({ title: 'Sucesso!', description: 'Jornada de trabalho criada com sucesso!' });
      }

      await batch.commit();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar',
        description: error.message,
      });
    }
  };

  const renderContent = () => {
    if (isEditMode && isLoadingData) {
        return <div className="p-6 flex justify-center items-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome da Jornada</Label>
                        <Input id="name" {...register("name")} placeholder="Ex: Comercial 8h-18h" />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label>Dias de Trabalho</Label>
                         <Controller
                            name="diasDeTrabalho"
                            control={control}
                            render={({ field }) => (
                                <div className="flex flex-wrap gap-4 items-center p-2 border rounded-md">
                                    {weekdays.map(day => (
                                        <div key={day.id} className="flex items-center gap-2">
                                            <Checkbox
                                                id={`day-${day.id}`}
                                                checked={field.value?.includes(day.id)}
                                                onCheckedChange={(checked) => {
                                                    const newValue = checked
                                                        ? [...(field.value || []), day.id]
                                                        : field.value?.filter((value) => value !== day.id);
                                                    field.onChange(newValue);
                                                }}
                                            />
                                            <Label htmlFor={`day-${day.id}`} className="font-normal select-none">{day.label}</Label>
                                        </div>
                                    ))}
                                </div>
                            )}
                        />
                        {errors.diasDeTrabalho && <p className="text-xs text-red-500 mt-1">{errors.diasDeTrabalho.message}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="entrada">Horário de Entrada</Label>
                            <Input id="entrada" type="time" {...register("entrada")} />
                            {errors.entrada && <p className="text-xs text-red-500 mt-1">{errors.entrada.message}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="saida">Horário de Saída</Label>
                            <Input id="saida" type="time" {...register("saida")} />
                            {errors.saida && <p className="text-xs text-red-500 mt-1">{errors.saida.message}</p>}
                        </div>
                    </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="saidaAlmoco">Saída para Almoço (opcional)</Label>
                            <Input id="saidaAlmoco" type="time" {...register("saidaAlmoco")} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="retornoAlmoco">Retorno do Almoço (opcional)</Label>
                            <Input id="retornoAlmoco" type="time" {...register("retornoAlmoco")} />
                        </div>
                    </div>
                    <div className="mt-6 border-t pt-4">
                        <h4 className="font-medium text-base mb-2">Resumo da Jornada</h4>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Horas por dia:</span>
                                <span className="font-semibold">{dailyHours.toFixed(2).replace('.',',')}h</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Horas por semana ({watch('diasDeTrabalho')?.length || 0} dias):</span>
                                <span className="font-semibold">{weeklyHours.toFixed(2).replace('.',',')}h</span>
                            </div>
                        </div>
                    </div>
                </div>
            </ScrollArea>
            <DialogFooter className="p-6 border-t">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
                <Button type="submit" disabled={isSubmitting || isLoadingData}>
                {(isSubmitting || isLoadingData) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? 'Salvar Alterações' : 'Salvar'}
                </Button>
            </DialogFooter>
        </form>
    );
  }
    
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">{isEditMode ? 'Editar Jornada' : 'Nova Jornada de Trabalho'}</DialogTitle>
          <DialogDescription>
            Preencha as informações do modelo de jornada.
          </DialogDescription>
        </DialogHeader>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
