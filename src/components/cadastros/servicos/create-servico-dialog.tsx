'use client';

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
import { useFirestore } from '@/firebase';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { Loader2, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';

const servicoSchema = z.object({
  name: z.string().min(2, { message: 'O nome é obrigatório.' }),
  description: z.string().optional(),
  unit: z.string().min(1, { message: 'A unidade é obrigatória.' }),
  price: z.coerce.number().positive({ message: 'O preço deve ser positivo.' }),
});

type ServicoFormData = z.infer<typeof servicoSchema>;

export function CreateServicoDialog() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const firestore = useFirestore();

  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<ServicoFormData>({
    resolver: zodResolver(servicoSchema),
  });

  const onSubmit = async (data: ServicoFormData) => {
    try {
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_servicos'));
      batch.set(newDocRef, data);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Serviço cadastrado com sucesso!',
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar',
        description: error.message,
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      reset();
    }
  }, [isOpen, reset]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Novo Serviço
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Cadastrar Novo Serviço</DialogTitle>
          <DialogDescription>
            Preencha os detalhes para cadastrar um novo serviço.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome do Serviço</Label>
                        <Input id="name" {...register('name')} />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="description">Descrição</Label>
                        <Textarea id="description" {...register('description')} />
                        {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                        <Label htmlFor="unit">Unidade</Label>
                        <Input id="unit" {...register('unit')} placeholder="Ex: m², h, un" />
                        {errors.unit && <p className="text-xs text-red-500 mt-1">{errors.unit.message}</p>}
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="price">Preço</Label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">R$</span>
                            <Input id="price" type="number" step="0.01" {...register('price')} placeholder="0,00" className="pl-9"/>
                        </div>
                        {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price.message}</p>}
                        </div>
                    </div>
                </div>
            </ScrollArea>
          <DialogFooter className="p-6 border-t">
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
