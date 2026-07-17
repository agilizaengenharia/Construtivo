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

const contaSchema = z.object({
  name: z.string().min(2, { message: 'O nome da conta é obrigatório.' }),
  bank: z.string().min(2, { message: 'O nome do banco é obrigatório.' }),
  agency: z.string().min(1, { message: 'A agência é obrigatória.' }),
  accountNumber: z.string().min(1, { message: 'O número da conta é obrigatório.' }),
});

type ContaFormData = z.infer<typeof contaSchema>;

export function CreateContaDialog() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const firestore = useFirestore();

  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<ContaFormData>({
    resolver: zodResolver(contaSchema),
  });

  const onSubmit = async (data: ContaFormData) => {
    try {
      const batch = writeBatch(firestore);
      const newDocRef = doc(collection(firestore, 'db_contas'));
      batch.set(newDocRef, data);
      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Conta bancária cadastrada com sucesso!',
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar conta',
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
          Nova Conta
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[80vw] h-[90vh] max-w-[80vw] p-0 flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Cadastrar Nova Conta Bancária</DialogTitle>
          <DialogDescription>
            Preencha os detalhes para cadastrar uma nova conta.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nome da Conta (Apelido)</Label>
                        <Input id="name" {...register('name')} placeholder="Ex: Conta Principal"/>
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="bank">Banco</Label>
                        <Input id="bank" {...register('bank')} placeholder="Ex: Banco do Brasil"/>
                        {errors.bank && <p className="text-xs text-red-500 mt-1">{errors.bank.message}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                        <Label htmlFor="agency">Agência</Label>
                        <Input id="agency" {...register('agency')} placeholder="Ex: 0001"/>
                        {errors.agency && <p className="text-xs text-red-500 mt-1">{errors.agency.message}</p>}
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="accountNumber">Número da Conta</Label>
                        <Input id="accountNumber" {...register('accountNumber')} placeholder="Ex: 12345-6"/>
                        {errors.accountNumber && <p className="text-xs text-red-500 mt-1">{errors.accountNumber.message}</p>}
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
