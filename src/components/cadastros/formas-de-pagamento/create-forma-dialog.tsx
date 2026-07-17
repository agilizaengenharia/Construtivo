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
import { ScrollArea } from '@/components/ui/scroll-area';

const formaSchema = z.object({
  name: z.string().min(2, { message: 'O nome é obrigatório.' }),
});

type FormaFormData = z.infer<typeof formaSchema>;

interface CreateFormaDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CreateFormaDialog({ open, onOpenChange }: CreateFormaDialogProps) {
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = useState(false);
  const firestore = useFirestore();

  const isControllable = open !== undefined && onOpenChange !== undefined;
  const isOpen = isControllable ? open : internalOpen;
  const setIsOpen = isControllable ? onOpenChange! : setInternalOpen;


  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<FormaFormData>({
    resolver: zodResolver(formaSchema),
  });

  const onSubmit = async (data: FormaFormData) => {
    try {
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_formas'));
      batch.set(newDocRef, data);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Forma de pagamento cadastrada com sucesso!',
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
      {!isControllable && (
        <DialogTrigger asChild>
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            Nova Forma
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Cadastrar Nova Forma de Pagamento</DialogTitle>
          <DialogDescription>
            Preencha os detalhes para cadastrar uma nova forma.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome</Label>
                        <Input id="name" {...register('name')} placeholder="Ex: PIX, Boleto, Cartão de Crédito"/>
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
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
