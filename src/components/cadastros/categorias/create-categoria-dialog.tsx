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
import { collection, writeBatch, doc } from 'firebase/firestore';
import { Loader2, PlusCircle, DollarSign } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';


const categoriaSchema = z.object({
  name: z.string().min(2, { message: 'O nome da categoria é obrigatório.' }),
  type: z.enum(['receita', 'despesa'], { required_error: 'O tipo é obrigatório.' }),
  color: z.string().optional(),
  icon: z.string().optional(),
});

type CategoriaFormData = z.infer<typeof categoriaSchema>;

interface CreateCategoriaDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CreateCategoriaDialog({ open, onOpenChange }: CreateCategoriaDialogProps) {
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = useState(false);
  const firestore = useFirestore();

  const isControllable = open !== undefined && onOpenChange !== undefined;
  const isOpen = isControllable ? open : internalOpen;
  const setIsOpen = isControllable ? onOpenChange! : setInternalOpen;

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset } = useForm<CategoriaFormData>({
    resolver: zodResolver(categoriaSchema),
    defaultValues: {
      color: '#888888',
    }
  });

  const onSubmit = async (data: CategoriaFormData) => {
    try {
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_categorias'));
      batch.set(newDocRef, data);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Categoria cadastrada com sucesso!',
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar categoria',
        description: error.message,
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      reset({ color: '#888888' });
    }
  }, [isOpen, reset]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!isControllable && (
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Nova Categoria
            </Button>
          </DialogTrigger>
      )}
      <DialogContent className="h-[90vh] sm:max-w-4xl p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Nova Categoria</DialogTitle>
          <DialogDescription>
            Preencha os detalhes para criar uma nova categoria.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="grid gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome da Categoria</Label>
                        <Input id="name" {...register('name')} />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="type">Tipo</Label>
                            <Controller
                            name="type"
                            control={control}
                            render={({ field }) => (
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <SelectTrigger id="type">
                                    <SelectValue placeholder="Selecione um tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="receita">Receita</SelectItem>
                                    <SelectItem value="despesa">Despesa</SelectItem>
                                </SelectContent>
                                </Select>
                            )}
                            />
                            {errors.type && <p className="text-xs text-red-500 mt-1">{errors.type.message}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="color">Cor</Label>
                            <Input id="color" type="color" {...register('color')} className="h-10 p-1" />
                            {errors.color && <p className="text-xs text-red-500 mt-1">{errors.color.message}</p>}
                        </div>
                    </div>
                    
                    <div className="space-y-2">
                        <Label htmlFor="icon">Ícone</Label>
                        <div className="relative">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input id="icon" {...register('icon')} placeholder="ex: dollar-sign" className="pl-9" />
                        </div>
                        <p className="text-xs text-muted-foreground">Nome do ícone de <a href="https://lucide.dev/icons/" target="_blank" rel="noopener noreferrer" className="underline">lucide.dev</a></p>
                        {errors.icon && <p className="text-xs text-red-500 mt-1">{errors.icon.message}</p>}
                    </div>
                </div>
            </ScrollArea>
          <DialogFooter className="p-6 border-t">
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
