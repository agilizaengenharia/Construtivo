'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Upload, FileJson, CheckCircle, Loader2, Trash2, Users, UserMinus, Info, Download } from 'lucide-react';
import { useFirestore, useUser, useCollection } from '@/firebase';
import { collection, serverTimestamp, getDocs, deleteDoc, doc, addDoc, writeBatch, updateDoc, setDoc, getDoc, DocumentReference, WriteBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { normalizeDateStringToYYYYMMDD, parseDateString } from '@/lib/utils';
import type { Obra, Pessoa } from '@/lib/types';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import { collectionDefs } from '@/lib/import-definitions';
import { SearchableSelect } from '@/components/ui/searchable-select';


type CollectionKey = keyof typeof collectionDefs;

export default function ImportadorPage() {
    const [selectedCollection, setSelectedCollection] = useState<CollectionKey | ''>('');
    const [file, setFile] = useState<File | null>(null);
    const [jsonData, setJsonData] = useState<any[] | null>(null);
    const [headers, setHeaders] = useState<string[]>([]);
    const [mapping, setMapping] = useState<Record<string, string>>({});
    const [isImporting, setIsImporting] = useState(false);
    const [importProgress, setImportProgress] = useState(0);
    const [importResult, setImportResult] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
    const [isClearing, setIsClearing] = useState(false);
    const [isMigrating, setIsMigrating] = useState(false);
    const [isRemovingDuplicates, setIsRemovingDuplicates] = useState(false);
    const [importMode, setImportMode] = useState<'create' | 'update'>('create');
    const [isExporting, setIsExporting] = useState(false);
    const [backupData, setBackupData] = useState<Record<string, any[]> | null>(null);
    const [isImportBackupDialogOpen, setIsImportBackupDialogOpen] = useState(false);
    const [isImportingBackup, setIsImportingBackup] = useState(false);
    const [isClearDataDialogOpen, setIsClearDataDialogOpen] = useState(false);
    const [clearDataPassword, setClearDataPassword] = useState('');
    const [importBackupPassword, setImportBackupPassword] = useState('');


    const firestore = useFirestore();
    const router = useRouter();
    const { user } = useUser();
    const { toast } = useToast();

    const obrasQuery = useMemo(() => collection(firestore, "db_obras"), [firestore]);
    const { data: obrasFromDb } = useCollection<Obra>(obrasQuery);

    const collectionOptions = useMemo(() => {
        return Object.entries(collectionDefs).map(([key, value]) => ({
          value: key,
          label: value.label,
        }));
    }, []);

    const resetState = () => {
        setFile(null);
        setJsonData(null);
        setHeaders([]);
        setMapping({});
        setImportResult(null);
        setIsImporting(false);
        setImportProgress(0);
    }
    
    const handleCollectionChange = (value: CollectionKey | string) => {
        resetState();
        setSelectedCollection(value as CollectionKey);
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;

        if (selectedFile.type === 'application/json') {
            setFile(selectedFile);
            setJsonData(null);
            setHeaders([]);
            setMapping({});
            setImportResult(null);

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const content = event.target?.result as string;
                    let data = JSON.parse(content);
                    
                    if (!Array.isArray(data)) {
                        const keys = Object.keys(data);
                        if (selectedCollection && collectionDefs[selectedCollection] && data[collectionDefs[selectedCollection].collectionName] && Array.isArray(data[collectionDefs[selectedCollection].collectionName])) {
                            data = data[collectionDefs[selectedCollection].collectionName];
                        } else {
                            const potentialArrayKey = keys.find(k => Array.isArray(data[k]));
                            if (potentialArrayKey) {
                                data = data[potentialArrayKey];
                            } else {
                                throw new Error("Não foi possível encontrar um array de objetos no arquivo JSON.");
                            }
                        }
                    }
                    
                    if (Array.isArray(data) && data.length > 0) {
                        setJsonData(data);
                        const allHeaders = data.reduce((acc, item) => {
                            Object.keys(item).forEach(key => {
                                if (!acc.includes(key)) {
                                    acc.push(key);
                                }
                            });
                            return acc;
                        }, [] as string[]);
                        setHeaders(allHeaders);
                    } else {
                        toast({ variant: 'destructive', title: 'Formato de JSON Inválido', description: 'O JSON deve conter um array de objetos com pelo menos um item.' });
                    }
                } catch (error: any) {
                    toast({ variant: 'destructive', title: 'Erro de Leitura', description: error.message || 'Não foi possível ler ou analisar o arquivo JSON.' });
                }
            };
            reader.readAsText(selectedFile);
        } else {
            toast({ variant: 'destructive', title: 'Arquivo Inválido', description: 'Por favor, selecione um arquivo JSON.' });
            setFile(null);
        }
    };

    const parseCurrency = (value: any): number | undefined => {
        if (typeof value === 'number') return value;
        if (typeof value !== 'string' || value.trim() === '') return undefined;
        
        let cleanedValue = value.replace(/R\$|\s/g, '');

        const lastComma = cleanedValue.lastIndexOf(',');
        const lastPeriod = cleanedValue.lastIndexOf('.');

        if (lastComma > lastPeriod) {
            cleanedValue = cleanedValue.replace(/\./g, '').replace(',', '.');
        } else if (lastPeriod > lastComma) {
            cleanedValue = cleanedValue.replace(/,/g, '');
        } else if (lastComma !== -1) {
            cleanedValue = cleanedValue.replace(',', '.');
        }
        
        const parsed = parseFloat(cleanedValue);
        return isNaN(parsed) ? undefined : parsed;
    };


    const handleMappingChange = (field: string, header: string) => {
        setMapping(prev => ({ ...prev, [field]: header }));
    };

    const handleImport = async () => {
        if (!jsonData || !firestore || !user || !selectedCollection) return;

        setIsImporting(true);
        setImportProgress(0);
        setImportResult(null);
        let successCount = 0;
        let failedCount = 0;
        const errorDetails: string[] = [];
        
        const total = jsonData.length;
        const CHUNK_SIZE = 499;

        const collectionInfo = collectionDefs[selectedCollection];
        const firestoreCollectionName = collectionInfo.collectionName;
        const isTransactionImport = firestoreCollectionName === 'db_transactions';
        const obrasMap = new Map(obrasFromDb?.map(o => [o.name.trim().toLowerCase(), o.id]));

        for (let i = 0; i < total; i += CHUNK_SIZE) {
            const chunk = jsonData.slice(i, i + CHUNK_SIZE);
            const batch = writeBatch(firestore);

            for (const [index, row] of chunk.entries()) {
                const rowIndex = i + index + 1;
                try {
                     const aliases: { [key: string]: string[] } = {
                        id: ['id', 'Id', 'ID'],
                        name: ['name', 'nome', 'Razão Social', 'Nome/Razão Social', 'Name'],
                        description: ['description', 'descricao', 'descrição', 'observacoes', 'observation', 'Description', 'notes', 'comentarios'],
                        status: ['status', 'situacao', 'situação', 'situacaoCadastral', 'Status', 'PAID', 'PENDING', 'situation'],
                        type: ['type', 'tipo', 'Type', 'EXPENSE', 'REVENUE'],
                        amount: ['amount', 'value', 'valor', 'Value'],
                        paidAmount: ['paidAmount', 'paidValue', 'valorPago', 'Valor Pago', 'Paid Value'],
                        dueDate: ['dueDate', 'date', 'vencimento', 'Vencimento', 'Due Date'],
                        paymentDate: ['paymentDate', 'dataPagamento', 'Data Pagamento', 'Payment Date'],
                        obs: ['obs', 'observation', 'observacoes', 'Observações', 'Observations', 'notes', 'comentarios'],
                        obraId: ['obraId', 'workId', 'workName', 'obraName', 'Obra', 'projeto', 'Projeto', 'Work Name', 'Project', 'projectName'],
                        budget: ['budget', 'valorContrato', 'orçamento', 'Orçamento', 'Budget', 'contractValue'],
                        contactEmail: ['email', 'E-mail', 'Email'],
                        contactPhone: ['phone', 'telefone', 'telefone_principal', 'Telefone Principal', 'Phone', 'telephone'],
                        cpfCnpj: ['cpfCnpj', 'CPF/CNPJ', 'taxId'],
                        cnpj: ['cnpj', 'CNPJ'],
                        admissionDate: ['admissionDate', 'data_admissao', 'Data Admissão', 'Admission Date', 'hireDate'],
                        dataNascFundacao: ['dataNascFundacao', 'data_nascimento', 'Data Fundação/Nascimento', 'birthDate', 'foundationDate', 'Birth Date', 'Foundation Date'],
                        referencePrice: ['referencePrice', 'price', 'valor', 'preco', 'preço', 'Reference Price', 'Price', 'refPrice'],
                        unit: ['unit', 'unidade', 'Unidade', 'Unit'],
                        code: ['code', 'codigo', 'código', 'Code'],
                        fornecedor_cliente: ['fornecedor_cliente', 'supplierName', 'supplierId', 'clientName', 'clientId', 'fornecedor', 'cliente', 'Fornecedor', 'Cliente', 'Supplier Name', 'Client Name', 'contact', 'contato'],
                        formaDePagamento: ['formaDePagamento', 'paymentMethodName', 'paymentMethodId', 'forma_pagamento', 'Forma de Pagamento', 'Payment Method', 'paymentType'],
                        category: ['category', 'categoryName', 'categoryId', 'categoria', 'Categoria', 'Category'],
                        rateio: ['rateio', 'rateioObras', 'WorkRateioItems', 'workRateioItems', 'costCenterRateioItems', 'distribution', 'rate']
                    };

                    const findValue = (aliasesToTry: string[]) => {
                        for (const alias of aliasesToTry) {
                            if (row[alias] !== undefined) return row[alias];
                        }
                        return undefined;
                    }
                    
                    if (isTransactionImport) {
                        const rowType = findValue(aliases['type'] || []);
                        if (!rowType || !String(rowType).toLowerCase().includes(collectionInfo.type)) {
                            continue;
                        }
                    }

                    const processedData: { [key: string]: any } = {};
                    
                    for (const field of collectionInfo.fields) {
                        let value: any;
                        const mappedHeader = mapping[field];
                        
                        if (mappedHeader && row[mappedHeader] !== undefined) {
                            value = row[mappedHeader];
                        } else {
                           value = findValue(aliases[field as keyof typeof aliases] || []);
                        }

                        if (value === undefined) continue;

                        if (['budget', 'amount', 'paidAmount', 'referencePrice', 'price', 'numeroParcelas'].includes(field)) {
                            value = parseCurrency(value);
                        } else if (['startDate', 'endDate', 'dueDate', 'paymentDate', 'dataNascFundacao', 'admissionDate'].includes(field)) {
                            const normalizedDate = normalizeDateStringToYYYYMMDD(value);
                            if (normalizedDate) {
                                value = normalizedDate;
                            } else {
                                value = undefined;
                            }
                        } else if (isTransactionImport && field === 'status') {
                             const statusString = String(value).toLowerCase();
                             value = statusString.includes('paid') || statusString.includes('pago') ? 'paid' : 'pending';
                        }
                        
                        if (value !== undefined && value !== null && value !== '') {
                            processedData[field] = value;
                        }
                    }

                    let rateioItems: any[] | null = null;
                    if (isTransactionImport) {
                        let rateioValue = findValue(aliases['rateio'] || []);
                        
                        if (rateioValue) {
                            if (Array.isArray(rateioValue) && rateioValue.length > 0) {
                                rateioItems = rateioValue.map((item: any) => ({
                                    obraName: item.targetName || item.obraName,
                                    percentual: item.percentage || item.percentual,
                                }));
                            } else if (typeof rateioValue === 'string') {
                                try {
                                    const parsedRateio = JSON.parse(rateioValue);
                                    if(Array.isArray(parsedRateio)) {
                                        rateioItems = parsedRateio.map((item: any) => ({
                                            obraName: item.targetName || item.obraName,
                                            percentual: item.percentage || item.percentual,
                                        }));
                                    }
                                } catch (error) {
                                    console.error("Erro ao analisar JSON de rateioValue:", error);
                                }
                            }
                        }
                    }
                    
                    const docId = processedData.id;

                    if (isTransactionImport && rateioItems && rateioItems.length > 0) {
                         if (Math.abs(rateioItems.reduce((sum, item) => sum + (Number(item.percentual) || 0), 0) - 100) > 0.01) {
                            errorDetails.push(`Linha ${rowIndex}: A soma dos percentuais do rateio não é 100.`);
                            failedCount++;
                            continue;
                        }

                        if (importMode === 'update' && docId) {
                            const docRefToVerify = doc(firestore, firestoreCollectionName, String(docId));
                            const docSnap = await getDoc(docRefToVerify);
                            if (docSnap.exists()) {
                                batch.delete(docRefToVerify);
                            }
                        }

                        for (const item of rateioItems) {
                            const obraName = item.obraName;
                            if (!obraName) continue;
                            
                            const foundObraId = obrasMap.get(String(obraName).trim().toLowerCase());
                            if (!foundObraId) continue;

                            const transactionAmount = (processedData.amount || 0) * (Number(item.percentual) / 100);
                            const finalDocData = { 
                                ...processedData, 
                                obraId: foundObraId, 
                                amount: transactionAmount, 
                                paidAmount: processedData.status === 'paid' ? transactionAmount : (processedData.paidAmount ? processedData.paidAmount * (Number(item.percentual) / 100) : 0),
                                createdAt: serverTimestamp() 
                            };
                            
                            delete finalDocData.id; delete finalDocData.rateio; 
                            Object.keys(finalDocData).forEach(key => (finalDocData[key] === undefined) && delete finalDocData[key]);
                            
                            const newDocRef = doc(collection(firestore, firestoreCollectionName));
                            batch.set(newDocRef, finalDocData);
                        }
                    } else {
                        if (isTransactionImport && processedData.obraId) {
                             const foundObraId = obrasMap.get(String(processedData.obraId).trim().toLowerCase());
                             if(foundObraId) {
                                processedData.obraId = foundObraId;
                             } else {
                                 delete processedData.obraId;
                             }
                        }

                        if (processedData.status === 'paid' && processedData.paidAmount === undefined && processedData.amount) {
                            processedData.paidAmount = processedData.amount;
                        }

                        const finalDocData = { ...processedData, createdAt: serverTimestamp() };
                        delete finalDocData.id;
                        
                        Object.keys(finalDocData).forEach(key => (finalDocData[key] === undefined) && delete finalDocData[key]);

                        let docRef;
                        if (importMode === 'update' && docId) {
                            docRef = doc(firestore, firestoreCollectionName, String(docId));
                            batch.set(docRef, finalDocData, { merge: true });
                        } else {
                            docRef = doc(collection(firestore, firestoreCollectionName));
                            batch.set(docRef, finalDocData);
                        }
                    }

                    successCount++;
                } catch (error: any) {
                    failedCount++;
                    if (errorDetails.length < 10) errorDetails.push(`Linha ${rowIndex}: ${error.message}`);
                }
            }
            await batch.commit();
            setImportProgress(((i + chunk.length) / total) * 100);
        }

        setIsImporting(false);
        setImportResult({ success: successCount, failed: failedCount, errors: errorDetails });
        
        let toastDescription = `${successCount} registros processados.`;
        if(failedCount > 0) {
            toastDescription += ` ${failedCount} falharam.`;
        }

        toast({
             title: 'Importação Concluída',
             description: toastDescription,
             duration: failedCount > 0 ? 9000 : 5000,
        });
        
        setFile(null);
        setJsonData(null);
        setHeaders([]);
        setMapping({});
        router.refresh();
    };

    const handleMigrateToPessoas = async () => {
        if (!firestore) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Conexão com o banco de dados não disponível.' });
            return;
        }

        setIsMigrating(true);
        toast({ title: 'Iniciando migração...', description: 'Lendo dados de clientes, fornecedores e funcionários.' });
        
        const MAX_OPS_PER_BATCH = 499;

        try {
            const clientesRef = collection(firestore, 'db_clientes');
            const fornecedoresRef = collection(firestore, 'db_fornecedores');
            const funcionariosRef = collection(firestore, 'db_funcionarios');
            const pessoasRef = collection(firestore, 'db_pessoas');

            const [clientesSnap, fornecedoresSnap, funcionariosSnap] = await Promise.all([
                getDocs(clientesRef),
                getDocs(fornecedoresRef),
                getDocs(funcionariosRef),
            ]);

            const pessoasMap = new Map<string, Partial<Pessoa>>();
            
            const getKey = (data: any) => (data.cpfCnpj || data.cnpj || data.email || data.name || '').toLowerCase();

            clientesSnap.forEach(doc => {
                const data = doc.data();
                const key = getKey(data);
                if (!key) return;
                
                const pessoa: Partial<Pessoa> = {
                    name: data.name, isCliente: true, isFornecedor: false, isFuncionario: false,
                    email: data.contactEmail || data.email, phone: data.contactPhone || data.celular,
                    cpfCnpj: data.cpfCnpj, status: data.status || 'Ativo', tipoPessoa: data.tipoPessoa || 'pessoa_juridica',
                    logradouro: data.logradouro, cidade: data.cidade, uf: data.uf, cep: data.cep,
                };
                pessoasMap.set(key, pessoa);
            });

            fornecedoresSnap.forEach(doc => {
                const data = doc.data();
                const key = getKey(data);
                if (!key) return;
                
                const existing = pessoasMap.get(key);
                if (existing) {
                    existing.isFornecedor = true;
                } else {
                    const pessoa: Partial<Pessoa> = {
                        name: data.name, isCliente: false, isFornecedor: true, isFuncionario: false,
                        email: data.contactEmail || data.email, phone: data.contactPhone || data.celular,
                        cpfCnpj: data.cpfCnpj || data.cnpj, status: data.status || 'Ativo', tipoPessoa: data.tipoPessoa || 'pessoa_juridica',
                        logradouro: data.logradouro, cidade: data.cidade, uf: data.uf, cep: data.cep,
                    };
                    pessoasMap.set(key, pessoa);
                }
            });

            funcionariosSnap.forEach(doc => {
                const data = doc.data();
                const key = getKey(data);
                if (!key) return;

                const existing = pessoasMap.get(key);
                if (existing) {
                    existing.isFuncionario = true;
                    existing.role = data.role;
                    existing.admissionDate = data.admissionDate;
                } else {
                     const pessoa: Partial<Pessoa> = {
                        name: data.name, isCliente: false, isFornecedor: false, isFuncionario: true,
                        email: data.email, phone: data.phone, cpfCnpj: data.cpfCnpj,
                        status: data.situacaoCadastral || 'Ativo', role: data.role, admissionDate: data.admissionDate,
                        tipoPessoa: data.tipoPessoa || 'pessoa_fisica',
                    };
                    pessoasMap.set(key, pessoa);
                }
            });

            if (pessoasMap.size === 0) {
                toast({ title: 'Nenhum dado para migrar.', description: 'As coleções de clientes, fornecedores e funcionários estão vazias.' });
                setIsMigrating(false);
                return;
            }
            
            const allPessoas = Array.from(pessoasMap.values());
            const chunks: Partial<Pessoa>[][] = [];
            for (let i = 0; i < allPessoas.length; i += MAX_OPS_PER_BATCH) {
                chunks.push(allPessoas.slice(i, i + MAX_OPS_PER_BATCH));
            }

            for (const chunk of chunks) {
                const batch = writeBatch(firestore);
                chunk.forEach(pessoaData => {
                    const newPessoaRef = doc(pessoasRef);
                    const sanitizedData: { [key: string]: any } = {};
                    for (const key in pessoaData) {
                        if (Object.prototype.hasOwnProperty.call(pessoaData, key)) {
                            const value = pessoaData[key as keyof typeof pessoaData];
                            if (value !== undefined) {
                                sanitizedData[key] = value;
                            }
                        }
                    }
                    batch.set(newPessoaRef, { ...sanitizedData, createdAt: serverTimestamp() });
                });
                await batch.commit();
            }

            toast({
                title: 'Migração Concluída!',
                description: `${allPessoas.length} registros foram migrados com sucesso para a coleção "Pessoas".`,
            });
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao migrar cadastros:", error);
            toast({ variant: 'destructive', title: 'Erro na Migração', description: 'Não foi possível migrar os dados. Verifique o console para mais detalhes.' });
        } finally {
            setIsMigrating(false);
        }
    };
    
    const handleClearData = async () => {
        if (clearDataPassword !== 'Agiliza2026$') {
            toast({
                variant: "destructive",
                title: "Senha incorreta",
                description: "A limpeza do banco de dados não foi realizada.",
            });
            return;
        }

        if (!firestore) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Conexão com o banco de dados não disponível.' });
            return;
        }

        setIsClearing(true);
        try {
            const collectionsToClear = [
                'db_transactions', 'db_obras', 'db_clientes', 'db_insumos', 'db_fornecedores',
                'db_servicos', 'db_categorias', 'db_atividades', 'db_funcionarios', 'db_centrodecusto',
                'db_condicoes', 'db_contas', 'db_formas', 'db_tipos_cadastro', 'db_pessoas'
            ];
            let deletedCount = 0;
            
            for (const collName of collectionsToClear) {
                const collRef = collection(firestore, collName);
                const snapshot = await getDocs(collRef);
                if (snapshot.empty) continue;

                const chunks = [];
                for (let i = 0; i < snapshot.docs.length; i += 500) {
                    chunks.push(snapshot.docs.slice(i, i + 500));
                }

                for (const chunk of chunks) {
                    const batch = writeBatch(firestore);
                    chunk.forEach(doc => batch.delete(doc.ref));
                    await batch.commit();
                }
                
                deletedCount += snapshot.size;
            }

            toast({
                title: 'Sucesso!',
                description: `${deletedCount} documentos foram removidos. O banco de dados está limpo.`,
            });
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao limpar os dados:", error);
            toast({ variant: 'destructive', title: 'Erro ao limpar dados', description: 'Não foi possível remover os dados. Verifique o console para mais detalhes.' });
        } finally {
            setIsClearing(false);
            setClearDataPassword('');
            setIsClearDataDialogOpen(false);
        }
    };
    
    const handleRemoveDuplicates = async () => {
        if (!firestore) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Conexão com o banco de dados não disponível.' });
            return;
        }
    
        setIsRemovingDuplicates(true);
        toast({ title: 'Iniciando verificação...', description: 'Lendo todos os cadastros de pessoas.' });
        
        let mergedCount = 0;
        let deletedCount = 0;
    
        try {
            const pessoasRef = collection(firestore, 'db_pessoas');
            const pessoasSnap = await getDocs(pessoasRef);
            const allPeople = pessoasSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pessoa));
    
            // Agrupamento por Nome, CPF/CNPJ ou Email
            const groups = new Map<string, Pessoa[]>();
    
            allPeople.forEach(person => {
                const keys = [
                    person.name?.trim().toLowerCase(),
                    person.cpfCnpj?.replace(/[^0-9]/g, ''),
                    person.email?.trim().toLowerCase()
                ].filter(k => !!k);

                // Tenta encontrar um grupo existente para qualquer uma das chaves
                let foundGroup: Pessoa[] | undefined;
                for (const key of keys) {
                    if (groups.has(key!)) {
                        foundGroup = groups.get(key!);
                        break;
                    }
                }

                if (foundGroup) {
                    // Adiciona a este grupo e atualiza todas as chaves do grupo para apontar para ele
                    foundGroup.push(person);
                    keys.forEach(k => groups.set(k!, foundGroup!));
                } else {
                    const newGroup = [person];
                    keys.forEach(k => groups.set(k!, newGroup));
                }
            });
            
            // Remove duplicatas do mapa (já que várias chaves podem apontar para o mesmo array)
            const uniqueGroups = Array.from(new Set(groups.values()));

            if (uniqueGroups.every(g => g.length <= 1)) {
                 toast({ title: 'Nenhuma duplicata encontrada', description: 'Seu cadastro de pessoas parece estar em ordem.' });
                 setIsRemovingDuplicates(false);
                 return;
            }

            const MAX_OPS_PER_BATCH = 499;
            let batch = writeBatch(firestore);
            let operationCount = 0;

            for (const people of uniqueGroups) {
                 if (people.length > 1) {
                    mergedCount++;
                    
                    // Ordena pelo registro com mais informações preenchidas
                    const countFields = (obj: any) => Object.values(obj).filter(v => v !== null && v !== undefined && v !== '' && v !== false).length;
                    people.sort((a, b) => countFields(b) - countFields(a));
                    
                    const master = { ...people[0] };
                    const duplicates = people.slice(1);
                    let hasChanges = false;
    
                    for (const dup of duplicates) {
                        // Consolida roles
                        if (dup.isCliente && !master.isCliente) { master.isCliente = true; hasChanges = true; }
                        if (dup.isFornecedor && !master.isFornecedor) { master.isFornecedor = true; hasChanges = true; }
                        if (dup.isFuncionario && !master.isFuncionario) { master.isFuncionario = true; hasChanges = true; }
    
                        // Preenche campos vazios
                        (Object.keys(dup) as Array<keyof Pessoa>).forEach(key => {
                            if (!master[key] && dup[key] && typeof master[key] !== 'boolean') {
                                 (master as any)[key] = dup[key];
                                 hasChanges = true;
                            }
                        });
                        
                        if (operationCount >= MAX_OPS_PER_BATCH) {
                            await batch.commit();
                            batch = writeBatch(firestore);
                            operationCount = 0;
                        }
                        batch.delete(doc(firestore, 'db_pessoas', dup.id));
                        operationCount++;
                        deletedCount++;
                    }
    
                    if (hasChanges) {
                        if (operationCount >= MAX_OPS_PER_BATCH) {
                            await batch.commit();
                            batch = writeBatch(firestore);
                            operationCount = 0;
                        }
                        const { id, ...updateData } = master;
                        batch.update(doc(firestore, 'db_pessoas', master.id), updateData);
                        operationCount++;
                    }
                 }
            }

            if (operationCount > 0) {
                await batch.commit();
            }
    
            toast({
                title: 'Limpeza Concluída!',
                description: `${deletedCount} cadastros duplicados foram removidos e ${mergedCount} grupos de registros foram consolidados.`,
            });
            router.refresh();
        } catch (error: any) {
            console.error("Erro ao remover duplicatas:", error);
            toast({ variant: 'destructive', title: 'Erro na Limpeza', description: 'Não foi possível remover as duplicatas. Verifique o console.' });
        } finally {
            setIsRemovingDuplicates(false);
        }
    };

    const handleExportAllData = async () => {
        if (!firestore) return;
        setIsExporting(true);
        toast({ title: "Iniciando exportação...", description: "Coletando dados de todas as coleções." });

        try {
            const collectionsToExport = [...new Set(Object.values(collectionDefs).map(def => def.collectionName))];
            const backupData: Record<string, any[]> = {};
            
            for (const collName of collectionsToExport) {
                const collRef = collection(firestore, collName);
                const snapshot = await getDocs(collRef);
                backupData[collName] = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            const jsonString = JSON.stringify(backupData, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const date = new Date().toISOString().slice(0, 10);
            a.href = url;
            a.download = `construcontrol-backup-${date}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            toast({ title: "Exportação Concluída!", description: "Seu backup foi baixado." });

        } catch (error: any) {
            console.error("Erro ao exportar dados:", error);
            toast({ variant: 'destructive', title: 'Erro na exportação', description: error.message });
        } finally {
            setIsExporting(false);
        }
    };

    const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const content = event.target?.result as string;
                const data = JSON.parse(content);
                setBackupData(data);
                setIsImportBackupDialogOpen(true);
            } catch (err: any) {
                toast({ variant: "destructive", title: "Arquivo de backup inválido", description: "O arquivo selecionado não é um JSON válido." });
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const handleImportBackup = async () => {
        if (importBackupPassword !== 'Agiliza2026$') {
            toast({
                variant: "destructive",
                title: "Senha incorreta",
                description: "A importação do backup não foi realizada.",
            });
            return;
        }
        if (!backupData || !firestore) return;
        
        setIsImportingBackup(true);
        setIsImportBackupDialogOpen(false);
        toast({ title: "Restaurando backup...", description: "Isso pode levar alguns minutos. Não feche esta página."});

        try {
            const collectionsToClear = Object.keys(backupData);
            for (const collName of collectionsToClear) {
                const collRef = collection(firestore, collName);
                const snapshot = await getDocs(collRef);
                if (snapshot.empty) continue;

                const deleteChunks: DocumentReference[][] = [];
                for (let i = 0; i < snapshot.docs.length; i += 500) {
                    deleteChunks.push(snapshot.docs.slice(i, i + 500).map(d => d.ref));
                }
                for (const chunk of deleteChunks) {
                    const deleteBatch = writeBatch(firestore);
                    chunk.forEach(ref => deleteBatch.delete(ref));
                    await deleteBatch.commit();
                }
            }

            let totalDocs = 0;
            for (const collName in backupData) {
                if (Object.prototype.hasOwnProperty.call(backupData, collName)) {
                    const docsToImport = backupData[collName];
                     if (docsToImport.length === 0) continue;

                    totalDocs += docsToImport.length;
                    
                    const importChunks = [];
                     for (let i = 0; i < docsToImport.length; i += 500) {
                        importChunks.push(docsToImport.slice(i, i + 500));
                    }

                    for (const chunk of importChunks) {
                        const importBatch = writeBatch(firestore);
                        chunk.forEach(docData => {
                            const { id, ...rest } = docData;
                            const docRef = id ? doc(firestore, collName, id) : doc(collection(firestore, collName));
                            importBatch.set(docRef, rest);
                        });
                        await importBatch.commit();
                    }
                }
            }
            
            toast({ title: "Restauração Concluída!", description: `${totalDocs} documentos importados com sucesso.`});
            router.refresh();
        } catch (error: any) {
             console.error("Erro ao importar backup:", error);
            toast({ variant: 'destructive', title: 'Erro na Importação', description: error.message });
        } finally {
            setIsImportingBackup(false);
            setBackupData(null);
            setImportBackupPassword('');
        }
    };


    return (
        <>
        <div className="flex flex-col gap-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold font-headline">Importador de Dados</h1>
                    <p className="text-muted-foreground">
                        Importe, exporte ou gerencie dados em massa.
                    </p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Backup e Restauração</CardTitle>
                    <CardDescription>
                        Exporte todos os dados do seu banco de dados para um único arquivo JSON, ou importe um backup para restaurar o estado do sistema.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-4">
                    <Button onClick={handleExportAllData} disabled={isExporting}>
                        {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                        Exportar Tudo (JSON)
                    </Button>
                    <Button variant="secondary" onClick={() => document.getElementById('backup-upload')?.click()} disabled={isImportingBackup}>
                        {isImportingBackup ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                        Importar Backup (JSON)
                    </Button>
                    <input
                        type="file"
                        id="backup-upload"
                        className="hidden"
                        accept=".json"
                        onChange={handleBackupFileChange}
                    />
                </CardContent>
            </Card>

             <Card>
                <CardHeader>
                    <CardTitle>Utilitários de Dados</CardTitle>
                    <CardDescription>
                        Ações de gerenciamento de dados em massa. Use com cuidado.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-4">
                     <Button variant="destructive" disabled={isClearing} onClick={() => setIsClearDataDialogOpen(true)}>
                        {isClearing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                        Limpar Banco de Dados
                    </Button>
                    <AlertDialog open={isClearDataDialogOpen} onOpenChange={(open) => {setIsClearDataDialogOpen(open); if(!open) setClearDataPassword('')}}>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Você tem certeza absoluta?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Essa ação não pode ser desfeita. Isso excluirá permanentemente todos os dados das principais coleções. Para confirmar, digite a senha de segurança.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <div className="space-y-2">
                                <Label htmlFor="clear-data-password">Senha de Segurança</Label>
                                <Input
                                    id="clear-data-password"
                                    type="password"
                                    value={clearDataPassword}
                                    onChange={(e) => setClearDataPassword(e.target.value)}
                                    placeholder="Digite a senha para confirmar"
                                />
                            </div>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                    onClick={handleClearData}
                                    disabled={isClearing || clearDataPassword !== 'Agiliza2026$'}
                                    className="bg-destructive hover:bg-destructive/90"
                                >
                                    {isClearing ? 'Limpando...' : 'Sim, limpar tudo'}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                    <Button onClick={handleMigrateToPessoas} disabled={isMigrating} variant="outline">
                        {isMigrating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                        Migrar Cadastros para Pessoas
                    </Button>
                    
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="secondary" disabled={isRemovingDuplicates}>
                                {isRemovingDuplicates ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserMinus className="mr-2 h-4 w-4" />}
                                Remover Duplicados (Auto)
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Esta ação irá procurar por cadastros duplicados (baseado em Nome, Documento ou E-mail) e irá consolidá-los em um único registro. Esta ação não pode ser desfeita.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                    onClick={handleRemoveDuplicates}
                                    disabled={isRemovingDuplicates}
                                >
                                    {isRemovingDuplicates ? 'Processando...' : 'Sim, consolidar cadastros'}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </CardContent>
            </Card>
            
            <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Importando com Rateio de Obras</AlertTitle>
                <AlertDescription>
                    Para importar transações com rateio, adicione uma coluna chamada `rateio` ao seu arquivo. O valor deve ser uma string JSON formatada como: {`'[{"obraName":"Nome da Obra 1","percentual":50},{"obraName":"Nome da Obra 2","percentual":50}]'`}. A soma dos percentuais deve ser 100.
                </AlertDescription>
            </Alert>

            <Card>
                <CardHeader>
                    <CardTitle>Passo 1: Selecionar Coleção e Enviar Arquivo</CardTitle>
                    <CardDescription>Escolha para qual coleção você deseja importar os dados e, em seguida, envie um arquivo JSON contendo um array de objetos.</CardDescription>
                </CardHeader>
                <CardContent className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <Label htmlFor="collection-select">Coleção de Destino</Label>
                        <SearchableSelect
                            id="collection-select"
                            options={collectionOptions}
                            value={selectedCollection}
                            onChange={(v) => handleCollectionChange(v as CollectionKey)}
                            placeholder="Selecione uma coleção"
                        />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="json-upload">Arquivo JSON</Label>
                        <div className="flex items-center gap-4">
                            <Input id="json-upload" type="file" accept=".json" onChange={handleFileChange} disabled={!selectedCollection} />
                        </div>
                         {file && <p className="text-sm text-muted-foreground">Arquivo selecionado: {file.name}</p>}
                    </div>
                     <div className="space-y-2 md:col-span-2">
                        <Label>Modo de Importação</Label>
                        <RadioGroup onValueChange={(v) => setImportMode(v as any)} value={importMode} className="flex gap-4 pt-2">
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="create" id="mode-create" />
                                <Label htmlFor="mode-create" className="font-normal">Criar novos registros</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="update" id="mode-update" />
                                <Label htmlFor="mode-update" className="font-normal">Atualizar/Criar registros (Upsert)</Label>
                            </div>
                        </RadioGroup>
                    </div>
                </CardContent>
            </Card>

            {importMode === 'update' && (
                <Alert variant="destructive">
                    <Info className="h-4 w-4" />
                    <AlertTitle>Modo de Atualização/Criação Ativado</AlertTitle>
                    <AlertDescription>
                        A atualização requer uma coluna no seu arquivo que corresponda ao campo <strong>ID (Chave)</strong>. Mapeie este campo no Passo 2. Se o ID existir, o registro será atualizado. Se não existir, um novo registro será criado.
                    </AlertDescription>
                </Alert>
            )}

            {selectedCollection && jsonData && headers.length > 0 && (
                <>
                    <Card>
                        <CardHeader>
                            <CardTitle>Passo 2: Mapear Campos de {collectionDefs[selectedCollection].label}</CardTitle>
                            <CardDescription>Combine as colunas do seu arquivo com os campos do sistema. O sistema tentará usar nomes comuns, mas revise o mapeamento.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ScrollArea className="max-h-[40vh]">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-1">
                                    {collectionDefs[selectedCollection].fields.map(field => (
                                        <div key={field} className="space-y-2">
                                            <Label htmlFor={`map-${field}`}>{collectionDefs[selectedCollection].fieldLabels[field as keyof typeof collectionDefs[CollectionKey]['fieldLabels']]}</Label>
                                            <SearchableSelect
                                                id={`map-${field}`}
                                                options={headers.map(h => ({ value: h, label: h }))}
                                                onChange={(value) => handleMappingChange(field, value)}
                                                placeholder="Selecione uma coluna"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Passo 3: Pré-visualização e Importação</CardTitle>
                            <CardDescription>Verifique os primeiros registros e inicie a importação.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="border rounded-lg overflow-auto max-h-96 mb-6">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            {headers.slice(0, 10).map(header => <TableHead key={header}>{header}</TableHead>)}
                                            {headers.length > 10 && <TableHead>...</TableHead>}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {jsonData.slice(0, 5).map((row, index) => (
                                            <TableRow key={row.id || row._id || index}>
                                                {headers.slice(0, 10).map(header => <TableCell key={header}>{String(row[header])}</TableCell>)}
                                                 {headers.length > 10 && <TableCell>...</TableCell>}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                            <div className="flex justify-end">
                                <Button onClick={handleImport} disabled={isImporting}>
                                    {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileJson className="mr-2 h-4 w-4" />}
                                    {isImporting ? 'Importando...' : `${importMode === 'create' ? 'Importar' : 'Atualizar'} ${jsonData.length} Registros`}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </>
            )}

            {isImporting && (
                <Card>
                    <CardHeader>
                        <CardTitle>Progresso da Importação</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Progress value={importProgress} />
                        <p className="text-center text-sm text-muted-foreground mt-2">{Math.round(importProgress)}%</p>
                    </CardContent>
                </Card>
            )}

            {importResult && (
                <Alert variant={importResult.failed > 0 ? "destructive" : "default"}>
                    <CheckCircle className="h-4 w-4" />
                    <AlertTitle>Importação Finalizada</AlertTitle>
                    <AlertDescription>
                        <p>{importResult.success} registros processados com sucesso.</p>
                        {importResult.failed > 0 && (
                             <div className="mt-2">
                                <p className="font-semibold">{importResult.failed} registros falharam. Primeiros erros:</p>
                                <ul className="list-disc list-inside text-xs mt-1">
                                    {importResult.errors.map((e, idx) => <li key={idx}>{e}</li>)}
                                </ul>
                            </div>
                        )}
                    </AlertDescription>
                </Alert>
            )}
        </div>

        <AlertDialog open={isImportBackupDialogOpen} onOpenChange={(open) => {setIsImportBackupDialogOpen(open); if(!open) setImportBackupPassword('')}}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Você tem certeza absoluta?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta ação não pode ser desfeita. Isso irá primeiramente <strong>apagar TODOS os dados atuais</strong> do seu banco de dados e depois substituí-los pelo conteúdo do arquivo de backup. Para confirmar, digite a senha de segurança.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-2">
                    <Label htmlFor="import-backup-password">Senha de Segurança</Label>
                    <Input
                        id="import-backup-password"
                        type="password"
                        value={importBackupPassword}
                        onChange={(e) => setImportBackupPassword(e.target.value)}
                        placeholder="Digite a senha para confirmar"
                    />
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={handleImportBackup}
                        disabled={isImportingBackup || importBackupPassword !== 'Agiliza2026$'}
                        className="bg-destructive hover:bg-destructive/90"
                    >
                        {isImportingBackup ? 'Importando...' : 'Sim, apagar e restaurar'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </>
    );
}
