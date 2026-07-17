'use client';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFirestore } from "@/firebase";
import { collection, getDocs } from "firebase/firestore";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Building, HardHat, Wrench, Briefcase, Tags, HandCoins, CreditCard, Banknote, ListTodo, FileText } from 'lucide-react';
import type { Pessoa } from '@/lib/types';


const allCards = [
    { name: 'Clientes', id: 'db_clientes', icon: Users },
    { name: 'Fornecedores', id: 'db_fornecedores', icon: Building },
    { name: 'Funcionários', id: 'db_funcionarios', icon: HardHat },
    { name: 'Insumos', id: 'db_insumos', icon: Wrench },
    { name: 'Serviços', id: 'db_servicos', icon: Briefcase },
    { name: 'Categorias', id: 'db_categorias', icon: Tags },
    { name: 'Centros de Custo', id: 'db_centrodecusto', icon: HandCoins },
    { name: 'Condições de Pgto.', id: 'db_condicoes', icon: FileText },
    { name: 'Contas Bancárias', id: 'db_contas', icon: CreditCard },
    { name: 'Formas de Pgto.', id: 'db_formas', icon: Banknote },
    { name: 'Tipos de Cadastro', id: 'db_tipos_cadastro', icon: ListTodo },
];

const simpleCollections = allCards.filter(c => !['db_clientes', 'db_fornecedores', 'db_funcionarios'].includes(c.id));


export default function VisaoGeralPage() {
    const firestore = useFirestore();
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchCounts = async () => {
            if (!firestore) return;
            setIsLoading(true);
            try {
                // Fetch counts for simple collections
                const simpleCountPromises = simpleCollections.map(async (c) => {
                    const collRef = collection(firestore, c.id);
                    const snapshot = await getDocs(collRef);
                    return { id: c.id, count: snapshot.size };
                });

                // Fetch a single collection for role-based counts
                const pessoasRef = collection(firestore, 'db_pessoas');
                const pessoasPromise = getDocs(pessoasRef);

                // Await all fetches
                const [simpleCountResults, pessoasSnapshot] = await Promise.all([
                    Promise.all(simpleCountPromises),
                    pessoasPromise,
                ]);
                
                const newCounts = simpleCountResults.reduce((acc, result) => {
                    acc[result.id] = result.count;
                    return acc;
                }, {} as Record<string, number>);

                // Manually count roles from 'db_pessoas'
                let clientesCount = 0;
                let fornecedoresCount = 0;
                let funcionariosCount = 0;
                pessoasSnapshot.forEach(doc => {
                    const data = doc.data() as Partial<Pessoa>;
                    if (data.isCliente) clientesCount++;
                    if (data.isFornecedor) fornecedoresCount++;
                    if (data.isFuncionario) funcionariosCount++;
                });

                // Assign manual counts to the state object using old IDs for UI mapping
                newCounts['db_clientes'] = clientesCount;
                newCounts['db_fornecedores'] = fornecedoresCount;
                newCounts['db_funcionarios'] = funcionariosCount;

                setCounts(newCounts);

            } catch (error) {
                console.error("Erro ao buscar contagem de cadastros:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchCounts();
    }, [firestore]);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold font-headline">Visão Geral de Cadastros</h1>
                <p className="text-muted-foreground">Um resumo de todos os seus dados mestres.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {allCards.map((item) => (
                    <Card key={item.id}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">{item.name}</CardTitle>
                            <item.icon className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <Skeleton className="h-8 w-1/2" />
                            ) : (
                                <div className="text-2xl font-bold">{counts[item.id] ?? 0}</div>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
