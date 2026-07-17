'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCollection, useFirestore, useUser } from '@/firebase';
import type { Pessoa, Avaliacao } from '@/lib/types';
import { collection, query, where, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Loader2, MessageCircle, ThumbsUp, ThumbsDown, Star } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface AvaliacaoDialogProps {
  employee: Pessoa;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const avaliacaoSchema = z.object({
  title: z.string().min(3, "O título é obrigatório."),
  date: z.string().min(1, "A data é obrigatória."),
  comunicacao: z.number().min(1).max(5),
  proatividade: z.number().min(1).max(5),
  trabalhoEmEquipe: z.number().min(1).max(5),
  qualidadeEntrega: z.number().min(1).max(5),
  pontualidade: z.number().min(1).max(5),
  pontosFortes: z.string().optional(),
  pontosAMelhorar: z.string().optional(),
  feedback: z.string().optional(),
});

type AvaliacaoFormData = z.infer<typeof avaliacaoSchema>;

const criterios = [
    { id: 'comunicacao', label: 'Comunicação' },
    { id: 'proatividade', label: 'Proatividade e Iniciativa' },
    { id: 'trabalhoEmEquipe', label: 'Trabalho em Equipe' },
    { id: 'qualidadeEntrega', label: 'Qualidade da Entrega' },
    { id: 'pontualidade', label: 'Pontualidade e Assiduidade' },
] as const;


function NovaAvaliacaoTab({ employee, onAvaliacaoAdded }: { employee: Pessoa, onAvaliacaoAdded: () => void }) {
    const { toast } = useToast();
    const firestore = useFirestore();
    const { user } = useUser();

    const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset } = useForm<AvaliacaoFormData>({
        resolver: zodResolver(avaliacaoSchema),
        defaultValues: {
            date: format(new Date(), 'yyyy-MM-dd'),
            comunicacao: 3,
            proatividade: 3,
            trabalhoEmEquipe: 3,
            qualidadeEntrega: 3,
            pontualidade: 3,
        }
    });

    const onSubmit = async (data: AvaliacaoFormData) => {
        if (!user) return;
        try {
            const batch = writeBatch(firestore);
            const newDocRef = doc(collection(firestore, 'db_avaliacoes'));

            const avaliacaoData: Omit<Avaliacao, 'id' | 'createdAt'> = {
                ...data,
                funcionarioId: employee.id,
                avaliadorName: user.displayName || user.email || 'Anônimo',
            };

            batch.set(newDocRef, { ...avaliacaoData, createdAt: serverTimestamp() });
            await batch.commit();

            toast({ title: 'Sucesso!', description: 'Avaliação registrada.' });
            reset();
            onAvaliacaoAdded();
        } catch(error: any) {
            toast({ variant: 'destructive', title: 'Erro ao salvar', description: error.message });
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <Label htmlFor="title">Título da Avaliação</Label>
                    <Input id="title" {...register('title')} placeholder="Ex: Avaliação Semestral 2024/2" />
                    {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title.message}</p>}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="date">Data</Label>
                    <Input id="date" type="date" {...register('date')} />
                    {errors.date && <p className="text-xs text-red-500 mt-1">{errors.date.message}</p>}
                </div>
            </div>

            <div className="space-y-4 rounded-md border p-4">
                <h3 className="font-semibold text-foreground">Critérios (1 a 5)</h3>
                {criterios.map(criterio => (
                    <div key={criterio.id} className="space-y-2">
                        <Label>{criterio.label}</Label>
                        <Controller
                            name={criterio.id}
                            control={control}
                            render={({ field: { value, onChange } }) => (
                                <div className="flex items-center gap-4">
                                    <Slider
                                        defaultValue={[value]}
                                        min={1}
                                        max={5}
                                        step={1}
                                        onValueChange={(values) => onChange(values[0])}
                                    />
                                    <span className="font-bold w-4 text-center">{value}</span>
                                </div>
                            )}
                        />
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <Label htmlFor="pontosFortes">Pontos Fortes</Label>
                    <Textarea id="pontosFortes" {...register('pontosFortes')} rows={5} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="pontosAMelhorar">Pontos a Melhorar</Label>
                    <Textarea id="pontosAMelhorar" {...register('pontosAMelhorar')} rows={5} />
                </div>
            </div>
            
            <div className="space-y-2">
                <Label htmlFor="feedback">Feedback Geral / Plano de Ação</Label>
                <Textarea id="feedback" {...register('feedback')} rows={5} />
            </div>

            <DialogFooter className="p-0">
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvar Avaliação
                </Button>
            </DialogFooter>
        </form>
    );
}

function HistoricoTab({ employee }: { employee: Pessoa }) {
    const firestore = useFirestore();
    const avaliacoesQuery = React.useMemo(() => 
        query(
            collection(firestore, 'db_avaliacoes'), 
            where('funcionarioId', '==', employee.id)
        ), 
    [firestore, employee.id]);

    const { data: avaliacoes, isLoading } = useCollection<Avaliacao>(avaliacoesQuery);

    const sortedAvaliacoes = React.useMemo(() => {
        if (!avaliacoes) return [];
        return [...avaliacoes].sort((a,b) => b.createdAt?.seconds - a.createdAt?.seconds);
    }, [avaliacoes]);

    const renderNota = (nota: number) => (
        <div className="flex items-center gap-1">
            {[1,2,3,4,5].map(i => (
                <Star key={i} className={cn("h-4 w-4", i <= nota ? "text-yellow-400 fill-yellow-400" : "text-muted-foreground")}/>
            ))}
        </div>
    );

    if (isLoading) {
        return <div className="flex justify-center items-center h-40"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }
    
    if (sortedAvaliacoes.length === 0) {
        return <p className="text-sm text-muted-foreground text-center py-8">Nenhuma avaliação encontrada para este funcionário.</p>
    }

    return (
         <Accordion type="single" collapsible className="w-full">
            {sortedAvaliacoes.map(avaliacao => (
                <AccordionItem value={avaliacao.id} key={avaliacao.id}>
                    <AccordionTrigger>
                        <div className="flex justify-between items-center w-full pr-4">
                           <span className="font-semibold">{avaliacao.title}</span>
                           <span className="text-sm text-muted-foreground">{format(new Date(avaliacao.date.replace(/-/g, '/')), "dd/MM/yyyy", { locale: ptBR })}</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                            {criterios.map(c => (
                                <div key={c.id} className="flex justify-between items-center">
                                    <span className="text-sm">{c.label}</span>
                                    {renderNota(avaliacao[c.id])}
                                </div>
                            ))}
                        </div>
                        <div className="space-y-3 pt-2">
                             <div>
                                <h4 className="font-semibold flex items-center gap-2 mb-1"><ThumbsUp className="h-4 w-4 text-green-500" /> Pontos Fortes</h4>
                                <p className="text-sm text-muted-foreground pl-6 whitespace-pre-wrap">{avaliacao.pontosFortes || "Nenhum informado."}</p>
                            </div>
                            <div>
                                <h4 className="font-semibold flex items-center gap-2 mb-1"><ThumbsDown className="h-4 w-4 text-red-500" /> Pontos a Melhorar</h4>
                                <p className="text-sm text-muted-foreground pl-6 whitespace-pre-wrap">{avaliacao.pontosAMelhorar || "Nenhum informado."}</p>
                            </div>
                             <div>
                                <h4 className="font-semibold flex items-center gap-2 mb-1"><MessageCircle className="h-4 w-4 text-blue-500" /> Feedback / Plano de Ação</h4>
                                <p className="text-sm text-muted-foreground pl-6 whitespace-pre-wrap">{avaliacao.feedback || "Nenhum informado."}</p>
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground text-right pt-2">Avaliador(a): {avaliacao.avaliadorName}</p>
                    </AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}


export function AvaliacaoDialog({ employee, open, onOpenChange }: AvaliacaoDialogProps) {
    const [activeTab, setActiveTab] = React.useState("nova");

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[90vw] h-[90vh] max-w-4xl p-0 flex flex-col">
                <DialogHeader className="p-6 pb-4 border-b">
                    <DialogTitle className="font-headline text-2xl">Avaliação de Desempenho: {employee.name}</DialogTitle>
                    <DialogDescription>
                        Registre novas avaliações e consulte o histórico de desempenho do funcionário.
                    </DialogDescription>
                </DialogHeader>
                <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                    <div className="px-6 border-b">
                        <TabsList>
                            <TabsTrigger value="nova">Nova Avaliação</TabsTrigger>
                            <TabsTrigger value="historico">Histórico</TabsTrigger>
                        </TabsList>
                    </div>
                     <ScrollArea className="flex-1">
                        <TabsContent value="nova" className="p-6">
                            <NovaAvaliacaoTab employee={employee} onAvaliacaoAdded={() => setActiveTab('historico')} />
                        </TabsContent>
                        <TabsContent value="historico" className="p-6">
                            <HistoricoTab employee={employee} />
                        </TabsContent>
                    </ScrollArea>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
