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
import { useFirestore, useUser } from '@/firebase';
import { collection, serverTimestamp, addDoc } from 'firebase/firestore';
import { Loader2, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const projectSchema = z.object({
  name: z.string().min(3, { message: "O nome do projeto deve ter pelo menos 3 caracteres." }),
  client: z.string().min(2, { message: "O nome do cliente é obrigatório." }),
  budget: z.coerce.number().positive({ message: "O orçamento deve ser um número positivo." }),
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), { message: "Data de início inválida." }),
  endDate: z.string().refine((val) => !isNaN(Date.parse(val)), { message: "Data de término inválida." }),
});

type ProjectFormData = z.infer<typeof projectSchema>;

export function CreateProjectDialog() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const firestore = useFirestore();
  const { user } = useUser();

  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
  });

  const onSubmit = async (data: ProjectFormData) => {
    if (!user) {
      toast({ variant: 'destructive', title: 'Erro', description: 'Você precisa estar logado para criar um projeto.' });
      return;
    }

    try {
      const newProject = {
        ...data,
        status: 'planning',
        members: {
          [user.uid]: 'owner'
        },
        createdAt: serverTimestamp(),
      };
      const projectsCollection = collection(firestore, 'projects');
      await addDoc(projectsCollection, newProject);

      toast({
        title: 'Sucesso!',
        description: 'Projeto criado com sucesso!',
      });
      setIsOpen(false);
      reset();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao criar projeto',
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
        <Button className="bg-primary hover:bg-primary/90">
          <PlusCircle className="mr-2 h-4 w-4" />
          Novo Projeto
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-headline">Criar Novo Projeto</DialogTitle>
          <DialogDescription>
            Preencha os detalhes abaixo para cadastrar um novo projeto.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">
              Nome
            </Label>
            <div className="col-span-3">
              <Input id="name" {...register("name")} className="w-full" />
              {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="client" className="text-right">
              Cliente
            </Label>
             <div className="col-span-3">
              <Input id="client" {...register("client")} className="w-full" />
              {errors.client && <p className="text-xs text-red-500 mt-1">{errors.client.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="budget" className="text-right">
              Orçamento
            </Label>
            <div className="col-span-3">
              <Input id="budget" type="number" {...register("budget")} className="w-full" />
              {errors.budget && <p className="text-xs text-red-500 mt-1">{errors.budget.message}</p>}
            </div>
          </div>
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="startDate" className="text-right">
              Início
            </Label>
            <div className="col-span-3">
              <Input id="startDate" type="date" {...register("startDate")} className="w-full" />
              {errors.startDate && <p className="text-xs text-red-500 mt-1">{errors.startDate.message}</p>}
            </div>
          </div>
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="endDate" className="text-right">
              Término
            </Label>
            <div className="col-span-3">
              <Input id="endDate" type="date" {...register("endDate")} className="w-full" />
              {errors.endDate && <p className="text-xs text-red-500 mt-1">{errors.endDate.message}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className="bg-accent hover:bg-accent/90">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Projeto
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
