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
import { collection, serverTimestamp, doc, writeBatch } from 'firebase/firestore';
import { Loader2, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';

const insumoSchema = z.object({
  name: z.string().min(3, { message: "O nome do insumo deve ter pelo menos 3 caracteres." }),
  code: z.string().optional(),
  category: z.string().optional(),
  unit: z.string().min(1, { message: "A unidade é obrigatória."}),
  referencePrice: z.coerce.number().optional(),
  status: z.enum(['Ativo', 'Inativo']),
});

type InsumoFormData = z.infer<typeof insumoSchema>;

export function CreateInsumoDialog() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const firestore = useFirestore();

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset } = useForm<InsumoFormData>({
    resolver: zodResolver(insumoSchema),
    defaultValues: {
        status: 'Ativo',
        referencePrice: 0,
    }
  });

  const onSubmit = async (data: InsumoFormData) => {
    try {
      const newInsumo = {
        ...data,
        createdAt: serverTimestamp(),
      };
      
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_insumos'));
      batch.set(newDocRef, newInsumo);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Insumo cadastrado com sucesso!',
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar insumo',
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
          Novo Insumo
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Cadastrar Novo Insumo</DialogTitle>
          <DialogDescription>
            Preencha os detalhes abaixo para cadastrar um novo insumo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome</Label>
                        <Input id="name" {...register("name")} />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="code">Código</Label>
                            <Input id="code" {...register("code")} />
                            {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code.message}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="unit">Unidade</Label>
                            <Input id="unit" {...register("unit")} placeholder="Ex: m², kg, un"/>
                            {errors.unit && <p className="text-xs text-red-500 mt-1">{errors.unit.message}</p>}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="category">Categoria</Label>
                        <Input id="category" {...register("category")} />
                        {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category.message}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="referencePrice">Preço de Referência</Label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">R$</span>
                                <Input id="referencePrice" type="number" step="0.01" {...register("referencePrice")} placeholder="0,00" className="pl-9"/>
                            </div>
                            {errors.referencePrice && <p className="text-xs text-red-500 mt-1">{errors.referencePrice.message}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="status">Status</Label>
                            <Controller
                                name="status"
                                control={control}
                                render={({ field }) => (
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <SelectTrigger id="status">
                                        <SelectValue placeholder="Selecione um status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Ativo">Ativo</SelectItem>
                                        <SelectItem value="Inativo">Inativo</SelectItem>
                                    </SelectContent>
                                    </Select>
                                )}
                            />
                        </div>
                    </div>
                </div>
            </ScrollArea>
          <DialogFooter className="p-6 border-t">
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Insumo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
