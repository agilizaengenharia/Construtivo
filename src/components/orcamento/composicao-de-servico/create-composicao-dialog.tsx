'use client';

import * as React from 'react';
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
import { useFirestore, useCollection } from '@/firebase';
import { collection, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { Loader2, PlusCircle, Trash2, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Insumo, Servico } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const composicaoItemSchema = z.object({
  type: z.enum(['insumo', 'servico']),
  id: z.string(),
  name: z.string(),
  unit: z.string(),
  unitCost: z.number(),
  quantity: z.coerce.number().min(0.0001, "Quantidade deve ser maior que zero."),
});

const composicaoSchema = z.object({
  code: z.string().min(1, "O código é obrigatório."),
  description: z.string().min(3, "A descrição é obrigatória."),
  unit: z.string().min(1, "A unidade é obrigatória."),
  items: z.array(composicaoItemSchema).min(1, "Adicione pelo menos um item à composição."),
});

type ComposicaoFormData = z.infer<typeof composicaoSchema>;
type ComposicaoItemFormData = z.infer<typeof composicaoItemSchema>;

interface CreateComposicaoDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const SearchableItemSelector: React.FC<{
  items: (Insumo | Servico)[];
  type: 'insumo' | 'servico';
  onSelect: (item: Insumo | Servico) => void;
}> = ({ items, type, onSelect }) => {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-start">
          <Search className="mr-2 h-4 w-4" />
          Adicionar {type === 'insumo' ? 'Insumo' : 'Serviço'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0" align="start">
        <Command>
          <CommandInput placeholder={`Buscar ${type}...`} />
          <CommandList>
            <CommandEmpty>Nenhum item encontrado.</CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={item.name}
                  onSelect={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                >
                  {item.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};


export function CreateComposicaoDialog({ open: openProp, onOpenChange: onOpenChangeProp }: CreateComposicaoDialogProps) {
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const firestore = useFirestore();

  const isControllable = openProp !== undefined && onOpenChangeProp !== undefined;
  const isOpen = isControllable ? openProp : internalOpen;
  const setIsOpen = isControllable ? onOpenChangeProp : setInternalOpen;
  
  const { data: insumos } = useCollection<Insumo>(React.useMemo(() => collection(firestore, 'db_insumos'), [firestore]));
  const { data: servicos } = useCollection<Servico>(React.useMemo(() => collection(firestore, 'db_servicos'), [firestore]));

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset, watch } = useForm<ComposicaoFormData>({
    resolver: zodResolver(composicaoSchema),
    defaultValues: {
      items: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = watch('items');
  const totalCost = React.useMemo(() => {
    return watchedItems.reduce((acc, item) => acc + item.quantity * item.unitCost, 0);
  }, [watchedItems]);

  const handleAddItem = (item: Insumo | Servico, type: 'insumo' | 'servico') => {
    append({
      type,
      id: item.id,
      name: item.name,
      unit: item.unit || '',
      unitCost: 'referencePrice' in item ? item.referencePrice || 0 : item.price || 0,
      quantity: 1,
    });
  };

  const onSubmit = async (data: ComposicaoFormData) => {
    try {
      const batch = writeBatch(firestore);
      const newComposicaoRef = doc(collection(firestore, 'db_composicoes'));
      
      const composicaoData = {
        code: data.code,
        description: data.description,
        unit: data.unit,
        totalCost: totalCost,
        createdAt: serverTimestamp(),
      };
      
      batch.set(newComposicaoRef, composicaoData);

      // In a real scenario, items might be a subcollection. For simplicity, we're not saving them yet.
      // This part would be added later if needed.

      await batch.commit();

      toast({
        title: 'Sucesso!',
        description: 'Composição de serviço criada com sucesso!',
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao criar composição',
        description: error.message,
      });
    }
  };

  React.useEffect(() => {
    if (!isOpen) {
      reset({ items: [] });
    }
  }, [isOpen, reset]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!isControllable && (
          <DialogTrigger asChild>
             <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Nova Composição
            </Button>
          </DialogTrigger>
      )}
      <DialogContent className="w-[90vw] max-w-4xl p-0 flex flex-col h-[90vh]">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-headline">Nova Composição de Serviço</DialogTitle>
          <DialogDescription>
            Defina o serviço e adicione os insumos e mão de obra necessários.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1">
                <div className="p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="code">Código</Label>
                            <Input id="code" {...register('code')} />
                            {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code.message}</p>}
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="unit">Unidade</Label>
                            <Input id="unit" {...register('unit')} />
                            {errors.unit && <p className="text-xs text-red-500 mt-1">{errors.unit.message}</p>}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="description">Descrição do Serviço</Label>
                        <Input id="description" {...register('description')} />
                        {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>}
                    </div>

                    <div className="space-y-4">
                        <h3 className="font-semibold">Itens da Composição</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <SearchableItemSelector items={insumos || []} type="insumo" onSelect={(item) => handleAddItem(item, 'insumo')} />
                            <SearchableItemSelector items={servicos || []} type="servico" onSelect={(item) => handleAddItem(item, 'servico')} />
                        </div>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-1/2">Item</TableHead>
                                        <TableHead>Un.</TableHead>
                                        <TableHead>Qtde.</TableHead>
                                        <TableHead>Custo Unit.</TableHead>
                                        <TableHead>Custo Total</TableHead>
                                        <TableHead></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {fields.length > 0 ? (
                                        fields.map((field, index) => {
                                            const item = watchedItems[index];
                                            const itemTotalCost = (item.quantity || 0) * (item.unitCost || 0);
                                            return (
                                                <TableRow key={field.id}>
                                                    <TableCell className="font-medium">{item.name}</TableCell>
                                                    <TableCell>{item.unit}</TableCell>
                                                    <TableCell>
                                                        <Input type="number" step="0.001" {...register(`items.${index}.quantity`)} className="h-8 w-24" />
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input type="number" step="0.01" {...register(`items.${index}.unitCost`)} className="h-8 w-24" />
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {itemTotalCost.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                                            <Trash2 className="h-4 w-4 text-destructive" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-24 text-center">Nenhum item adicionado.</TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                         {errors.items && <p className="text-xs text-red-500 mt-1">{errors.items.message || errors.items.root?.message}</p>}
                    </div>
                </div>
            </ScrollArea>
          <DialogFooter className="p-6 border-t bg-background flex-none">
            <div className="flex w-full items-center justify-between">
                <div className="text-lg font-bold">
                    Custo Total da Composição: {totalCost.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <div className="flex gap-2">
                    <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancelar</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Salvar Composição
                    </Button>
                </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
