'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, serverTimestamp, doc, writeBatch } from 'firebase/firestore';
import { Loader2, Plus } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ScrollArea } from '../ui/scroll-area';

const atividadeSchema = z.object({
  name: z.string().min(3, { message: 'O nome da atividade é obrigatório.' }),
  description: z.string().optional(),
  status: z.enum(['A Fazer', 'Em Andamento', 'Concluída']),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type AtividadeFormData = z.infer<typeof atividadeSchema>;

interface CreateAtividadeDialogProps {
  obraId: string;
  onSuccess?: () => void;
}

export function CreateAtividadeDialog({ obraId, onSuccess }: CreateAtividadeDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isOpen, setIsOpen] = useState(false);

  const { control, register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<AtividadeFormData>({
    resolver: zodResolver(atividadeSchema),
    defaultValues: {
      status: 'A Fazer',
      name: '',
      description: '',
      startDate: '',
      endDate: '',
    },
  });

  const onSubmit = async (data: AtividadeFormData) => {
    try {
      const newAtividade = {
        ...data,
        obraId,
        createdAt: serverTimestamp(),
      };
      
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_atividades'));
      batch.set(newDocRef, newAtividade);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Nova atividade cadastrada.',
      });
      setIsOpen(false);
      onSuccess?.();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao criar atividade',
        description: error.message,
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      reset();
    }
  }, [isOpen, reset]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Nova Atividade
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline text-2xl">Criar Nova Atividade</DialogTitle>
          <DialogDescription>
            Preencha os detalhes da nova tarefa para a obra.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome da Atividade</Label>
                        <Input id="name" {...register('name')} />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="description">Descrição (Opcional)</Label>
                        <Textarea id="description" {...register('description')} />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="status">Status</Label>
                        <Controller
                        name="status"
                        control={control}
                        render={({ field }) => (
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <SelectTrigger id="status">
                                <SelectValue placeholder="Selecione o status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="A Fazer">A Fazer</SelectItem>
                                <SelectItem value="Em Andamento">Em Andamento</SelectItem>
                                <SelectItem value="Concluída">Concluída</SelectItem>
                            </SelectContent>
                            </Select>
                        )}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                        <Label htmlFor="startDate">Data de Início</Label>
                        <Input id="startDate" type="date" {...register('startDate')} />
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="endDate">Prazo Final</Label>
                        <Input id="endDate" type="date" {...register('endDate')} />
                        </div>
                    </div>
                </div>
            </ScrollArea>
          <DialogFooter className="p-6 border-t">
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Atividade
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
