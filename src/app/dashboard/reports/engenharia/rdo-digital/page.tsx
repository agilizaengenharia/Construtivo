'use client';
import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Filter, Calendar as CalendarIcon, Plus, Sun, Cloud, CloudRain, Users, HardHat } from "lucide-react";
import { useCollection, useFirestore } from "@/firebase";
import { collection } from "firebase/firestore";
import { Obra } from "@/lib/types";
import { format } from "date-fns";
import { ptBR } from 'date-fns/locale';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { parseDateString } from '@/lib/utils';
import { SearchableSelect } from '@/components/ui/searchable-select';

// Mock data structure for RDO
interface RdoData {
  id: string;
  obraId: string;
  obraName: string;
  date: string;
  clima: {
    manha: 'sol' | 'nublado' | 'chuva';
    tarde: 'sol' | 'nublado' | 'chuva';
  };
  equipe: {
    propria: number;
    empreiteira: number;
  };
  atividades: { description: string; concluido: boolean }[];
  ocorrencias: string;
}

// Mock data for demonstration
const mockRdos: RdoData[] = [
  {
    id: 'rdo1',
    obraId: 'obra1',
    obraName: 'Residencial Vista Verde',
    date: '2024-07-28',
    clima: { manha: 'sol', tarde: 'sol' },
    equipe: { propria: 15, empreiteira: 8 },
    atividades: [
      { description: 'Escavação da fundação do Bloco A', concluido: true },
      { description: 'Montagem da armadura das sapatas Z1 a Z5', concluido: true },
      { description: 'Concretagem das sapatas Z1 a Z5', concluido: false },
    ],
    ocorrencias: 'A betoneira apresentou um pequeno vazamento. Manutenção agendada.',
  },
  {
    id: 'rdo2',
    obraId: 'obra1',
    obraName: 'Residencial Vista Verde',
    date: '2024-07-27',
    clima: { manha: 'nublado', tarde: 'chuva' },
    equipe: { propria: 12, empreiteira: 5 },
    atividades: [
      { description: 'Limpeza e preparação do terreno para o Bloco A', concluido: true },
      { description: 'Marcação topográfica das sapatas', concluido: true },
    ],
    ocorrencias: 'Chuva forte no período da tarde interrompeu os trabalhos externos. Equipe foi realocada para o almoxarifado.',
  },
    {
    id: 'rdo3',
    obraId: 'obra2',
    obraName: 'Edifício Corporativo Central',
    date: '2024-07-28',
    clima: { manha: 'sol', tarde: 'nublado' },
    equipe: { propria: 25, empreiteira: 15 },
    atividades: [
      { description: 'Instalação da fachada de vidro - 5º andar', concluido: true },
      { description: 'Assentamento de piso porcelanato no 3º andar', concluido: false },
    ],
    ocorrencias: 'A entrega do porcelanato atrasou 2 horas.',
  },
];

const ClimaIcon = ({ clima }: { clima: 'sol' | 'nublado' | 'chuva' }) => {
  switch (clima) {
    case 'sol': return <Sun className="h-5 w-5 text-yellow-500" />;
    case 'nublado': return <Cloud className="h-5 w-5 text-gray-500" />;
    case 'chuva': return <CloudRain className="h-5 w-5 text-blue-500" />;
    default: return null;
  }
};

export default function RdoDigitalPage() {
    const [selectedObraId, setSelectedObraId] = React.useState('all');
    const [date, setDate] = React.useState<Date | undefined>(undefined);

    React.useEffect(() => {
        setDate(new Date());
    }, []);

    const firestore = useFirestore();
    const obrasQuery = React.useMemo(() => collection(firestore, 'db_obras'), [firestore]);
    const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(obrasQuery);

    const obraOptions = React.useMemo(() => {
        if (!obrasData) return [];
        const options = obrasData.map(o => ({ value: o.id, label: o.name }));
        options.unshift({ value: 'all', label: 'Visão Geral (Todas as Obras)' });
        return options;
    }, [obrasData]);


    const filteredRdos = React.useMemo(() => {
        if (!date) return [];
        return mockRdos.filter(rdo => {
            const rdoDate = format(parseDateString(rdo.date)!, 'yyyy-MM-dd');
            const selectedDate = format(date, 'yyyy-MM-dd');
            const isSameDate = rdoDate === selectedDate;
            const isSameObra = selectedObraId === 'all' || rdo.obraId === selectedObraId;
            return isSameDate && isSameObra;
        });
    }, [date, selectedObraId]);


  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-3xl font-bold font-headline">RDO Digital (Relatório Diário de Obra)</h1>
            <p className="text-muted-foreground">
                Registro diário de mão de obra, clima, impedimentos e avanços do projeto.
            </p>
        </div>

        <Card>
            <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" /> Filtros
            </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-4">
                <SearchableSelect
                    id="rdo-obra-filter"
                    options={obraOptions}
                    value={selectedObraId}
                    onChange={setSelectedObraId}
                    placeholder="Filtrar por obra..."
                    className="w-full sm:w-[300px]"
                />
                 <Popover>
                    <PopoverTrigger asChild>
                        <Button
                        id="date"
                        variant={"outline"}
                        className={cn(
                            "w-full sm:w-[300px] justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                        )}
                        >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date ? (
                            format(date, "PPP", { locale: ptBR })
                        ) : (
                            <span>Selecione uma data</span>
                        )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                        initialFocus
                        mode="single"
                        selected={date}
                        onSelect={setDate}
                        />
                    </PopoverContent>
                </Popover>
                <Button className="ml-auto">
                    <Plus className="mr-2 h-4 w-4" /> Novo RDO
                </Button>
            </CardContent>
        </Card>
        
        <ScrollArea className="h-[calc(100vh-22rem)]">
            <div className="space-y-6 pr-4">
                {filteredRdos.length > 0 ? (
                    filteredRdos.map(rdo => (
                        <Card key={rdo.id}>
                            <CardHeader>
                                <CardTitle>{rdo.obraName}</CardTitle>
                                <CardDescription>Relatório de {format(parseDateString(rdo.date)!, "PPP", { locale: ptBR })}</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <h4 className="font-semibold">Clima</h4>
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center gap-2 text-sm"><span className="font-medium">Manhã:</span> <ClimaIcon clima={rdo.clima.manha} /></div>
                                            <div className="flex items-center gap-2 text-sm"><span className="font-medium">Tarde:</span> <ClimaIcon clima={rdo.clima.tarde} /></div>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <h4 className="font-semibold">Equipe Presente</h4>
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center gap-2 text-sm"><Users className="h-4 w-4"/> <span className="font-medium">Própria:</span> {rdo.equipe.propria}</div>
                                            <div className="flex items-center gap-2 text-sm"><HardHat className="h-4 w-4"/> <span className="font-medium">Empreiteira:</span> {rdo.equipe.empreiteira}</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <h4 className="font-semibold">Atividades do Dia</h4>
                                    <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground pl-2">
                                        {rdo.atividades.map((ativ, index) => (
                                            <li key={index}>{ativ.description} {ativ.concluido && <span className="text-green-600 font-semibold">(Concluído)</span>}</li>
                                        ))}
                                    </ul>
                                </div>
                                 <div className="space-y-2">
                                    <h4 className="font-semibold">Ocorrências e Observações</h4>
                                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{rdo.ocorrencias}</p>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <Card>
                        <CardContent className="flex flex-1 h-80 items-center justify-center rounded-lg border border-dashed shadow-sm">
                            <div className="flex flex-col items-center gap-1 text-center">
                                <h3 className="text-2xl font-bold tracking-tight">Nenhum RDO encontrado</h3>
                                <p className="text-sm text-muted-foreground">Não há relatórios para a obra e data selecionadas.</p>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </ScrollArea>

    </div>
  );
}
