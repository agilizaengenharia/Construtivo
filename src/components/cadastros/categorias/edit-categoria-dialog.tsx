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
import { doc, writeBatch, getDoc } from 'firebase/firestore';
import { Loader2, DollarSign } from 'lucide-react';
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
import type { Categoria } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';


const categoriaSchema = z.object({
  name: z.string().min(2, { message: 'O nome da categoria é obrigatório.' }),
  type: z.enum(['receita', 'despesa'], { required_error: 'O tipo é obrigatório.' }),
  color: z.string().optional(),
  icon: z.string().optional(),
});

type CategoriaFormData = z.infer<typeof categoriaSchema>;

interface EditCategoriaDialogProps {
  categoriaId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCategoriaDialog({ categoriaId, open, onOpenChange }: EditCategoriaDialogProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isLoadingData, setIsLoadingData] = useState(true);

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset } = useForm<CategoriaFormData>({
    resolver: zodResolver(categoriaSchema),
  });

  useEffect(() => {
    if (open && categoriaId) {
      const fetchCategoria = async () => {
        setIsLoadingData(true);
        try {
          const docRef = doc(firestore, 'db_categorias', categoriaId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const fetchedData = docSnap.data() as Categoria;
            reset({
              name: fetchedData.name,
              type: fetchedData.type,
              color: fetchedData.color || '#888888',
              icon: fetchedData.icon,
            });
          } else {
            toast({ variant: "destructive", title: "Erro", description: "Categoria não encontrada." });
            onOpenChange(false);
          }
        } catch (error) {
          toast({ variant: "destructive", title: "Erro ao carregar dados", description: "Não foi possível carregar a categoria." });
          onOpenChange(false);
        } finally {
          setIsLoadingData(false);
        }
      };
      fetchCategoria();
    }
  }, [open, categoriaId, firestore, onOpenChange, reset, toast]);


  const onSubmit = async (data: CategoriaFormData) => {
    if (!categoriaId) return;
    try {
      const batch = writeBatch(firestore);
      const docRef = doc(firestore, 'db_categorias', categoriaId);
      batch.update(docRef, data as any);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Categoria atualizada com sucesso!',
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao atualizar categoria',
        description: error.message,
      });
    }
  };

  const renderContent = () => {
    if (isLoadingData) {
        return (
            <div className="p-6 space-y-4">
                <Skeleton className="h-10 w-full" />
                 <div className="grid grid-cols-2 gap-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <Skeleton className="h-10 w-full" />
            </div>
        );
    }

    return (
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
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting || isLoadingData}>
              {(isSubmitting || isLoadingData) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </form>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[90vh] sm:max-w-4xl p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Editar Categoria</DialogTitle>
          <DialogDescription>
            Atualize os detalhes da categoria.
          </DialogDescription>
        </DialogHeader>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
