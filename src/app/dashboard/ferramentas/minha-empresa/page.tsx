'use client';

import * as React from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Save, Search, Upload, Loader2, Lightbulb, Bot, Image as ImageIcon } from "lucide-react";
import { useFirestore, useCollection, useFirebaseApp } from '@/firebase';
import { collection, doc, setDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { Empresa, SimplesNacionalAnexo } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { updateSimplesTables } from '@/ai/flows/update-simples-flow';


// Zod schema for form validation
const empresaSchema = z.object({
  codigo: z.string().optional(),
  tipoEmpresa: z.enum(['matriz', 'filial']),
  crt: z.enum(['simples_nacional', 'simples_nacional_excesso', 'regime_normal']),
  cnpj: z.string().min(1, "CNPJ é obrigatório."),
  ie: z.string().optional(),
  im: z.string().optional(),
  nomeFantasia: z.string().min(1, "Nome Fantasia é obrigatório."),
  razaoSocial: z.string().min(1, "Razão Social é obrigatória."),
  cnae: z.string().optional(),
  ieSt: z.string().optional(),
  cep: z.string().optional(),
  endereco: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  uf: z.string().optional(),
  responsavel: z.string().optional(),
  email: z.string().email({ message: "E-mail inválido." }).optional().or(z.literal('')),
  telefone: z.string().optional(),
  fax: z.string().optional(),
  crtIssqn: z.string().optional(),
  usarImagemFundo: z.boolean().default(false),
  imagemFundoUrl: z.string().optional(),
  logoUrl: z.string().optional(),
});

type EmpresaFormData = z.infer<typeof empresaSchema>;


function PlaceholderTab({title}: {title: string}) {
    return (
        <Card>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription>Funcionalidade em desenvolvimento.</CardDescription>
            </CardHeader>
             <CardContent className="flex justify-center items-center h-48">
                <p className="text-muted-foreground">Em breve...</p>
            </CardContent>
        </Card>
    )
}

function TabelaSimplesTab() {
    const firestore = useFirestore();
    const simplesCollectionQuery = React.useMemo(() => collection(firestore, 'db_simples_nacional'), [firestore]);
    const { data: simplesData, isLoading: isLoadingData } = useCollection<SimplesNacionalAnexo>(simplesCollectionQuery);

    const [isUpdating, setIsUpdating] = React.useState(false);
    const { toast } = useToast();

    const handleUpdate = async () => {
        setIsUpdating(true);
        try {
            await updateSimplesTables();
            toast({
                title: "Tabelas Atualizadas!",
                description: "Os dados do Simples Nacional foram atualizados com sucesso.",
            });
        } catch (error) {
            console.error("Erro ao atualizar tabelas do Simples:", error);
            toast({
                variant: 'destructive',
                title: "Erro na Atualização",
                description: "Não foi possível buscar os dados mais recentes.",
            });
        } finally {
            setIsUpdating(false);
        }
    };
    
    const sortedSimplesData = React.useMemo(() => {
        if (!simplesData) return [];
        return [...simplesData].sort((a,b) => (a.slug || '').localeCompare(b.slug || ''));
    }, [simplesData]);

    return (
        <Card>
        <CardHeader>
            <div className="flex justify-between items-start">
                <div>
                    <CardTitle>Tabela do Simples Nacional</CardTitle>
                    <CardDescription>
                    Tabelas com as alíquotas do Simples Nacional por faixa de faturamento.
                    </CardDescription>
                </div>
                <Button onClick={handleUpdate} disabled={isUpdating}>
                    {isUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bot className="mr-2 h-4 w-4" />}
                    Atualizar Tabelas
                </Button>
            </div>
        </CardHeader>
        <CardContent className="space-y-6">
            <Alert>
                <Lightbulb className="h-4 w-4" />
                <AlertTitle>Dados da Receita Federal</AlertTitle>
                <AlertDescription>
                    Os dados são obtidos por um fluxo de IA que busca as informações mais recentes e as armazena no banco de dados.
                </AlertDescription>
            </Alert>
            
            {(isLoadingData || isUpdating) && (
                 <div className="flex justify-center items-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                 </div>
            )}

            {!isLoadingData && !isUpdating && sortedSimplesData.length === 0 && (
                <div className="flex justify-center items-center h-64 border border-dashed rounded-lg">
                    <p className="text-muted-foreground">Clique em &quot;Atualizar Tabelas&quot; para carregar os dados.</p>
                </div>
            )}

            {!isLoadingData && !isUpdating && sortedSimplesData.length > 0 && (
                <Tabs defaultValue={sortedSimplesData[0].slug} className="w-full">
                    <TabsList>
                        {sortedSimplesData.map(anexo => (
                            <TabsTrigger key={anexo.slug} value={anexo.slug}>{anexo.name}</TabsTrigger>
                        ))}
                    </TabsList>
                    {sortedSimplesData.map(anexo => (
                        <TabsContent key={anexo.slug} value={anexo.slug} className="mt-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle>{anexo.name}</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Faixa</TableHead>
                                                    <TableHead>Receita Bruta em 12 Meses</TableHead>
                                                    <TableHead>Alíquota</TableHead>
                                                    <TableHead className="text-right">Valor a Deduzir</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {anexo.faixas.map((row) => (
                                                    <TableRow key={row.faixa}>
                                                        <TableCell className="font-medium">{row.faixa}</TableCell>
                                                        <TableCell>{row.receita}</TableCell>
                                                        <TableCell>{row.aliquota}</TableCell>
                                                        <TableCell className="text-right">{row.aDeduzir}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    ))}
                </Tabs>
            )}
        </CardContent>
        </Card>
    );
}


export default function MinhaEmpresaPage() {
  const { toast } = useToast();
  const firestore = useFirestore();
  const app = useFirebaseApp();

  const empresaQuery = React.useMemo(() => collection(firestore, 'db_empresa'), [firestore]);
  const { data: empresaData, isLoading } = useCollection<Empresa>(empresaQuery);
  const empresa = React.useMemo(() => empresaData?.[0], [empresaData]);

  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  const { register, handleSubmit, control, formState: { errors, isSubmitting }, reset, setValue, watch } = useForm<EmpresaFormData>({
    resolver: zodResolver(empresaSchema),
  });

  const logoUrl = watch('logoUrl');

  React.useEffect(() => {
    if (empresa) {
        reset(empresa);
    }
  }, [empresa, reset]);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        toast({
            variant: 'destructive',
            title: 'Arquivo inválido',
            description: 'Por favor, selecione um arquivo de imagem.',
        });
        return;
    }

    setIsUploadingLogo(true);

    try {
        const storage = getStorage(app);
        const fileName = `logo_${Date.now()}`;
        const fileExtension = file.name.split('.').pop();
        const filePath = `company_assets/${empresa?.id || 'main'}/${fileName}.${fileExtension}`;
        const sRef = storageRef(storage, filePath);
        
        await uploadBytes(sRef, file);
        const downloadURL = await getDownloadURL(sRef);
        
        setValue('logoUrl', downloadURL, { shouldDirty: true });
        toast({
            title: 'Upload Concluído!',
            description: 'Logotipo carregado. Clique em "Salvar Alterações" para aplicar.',
        });
    } catch (err: any) {
        console.error("Upload error details:", err);
        toast({
            variant: 'destructive',
            title: 'Erro no Upload',
            description: `Não foi possível carregar o logotipo: ${err.message}`,
        });
    } finally {
        setIsUploadingLogo(false);
    }
  };


  const onSubmit = async (data: EmpresaFormData) => {
    try {
        const docId = empresa?.id || 'main_company_doc';
        const docRef = doc(firestore, 'db_empresa', docId);
        
        await setDoc(docRef, data, { merge: true });

        toast({
            title: "Sucesso!",
            description: "Os dados da empresa foram salvos.",
        });
    } catch(error: any) {
        toast({
            variant: "destructive",
            title: "Erro ao salvar",
            description: "Não foi possível salvar os dados da empresa. " + error.message,
        });
    }
  };
  
  const renderLoadingSkeleton = () => (
     <CardContent className="pt-6 space-y-6">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
     </CardContent>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Minha Empresa</h1>
        <p className="text-muted-foreground">
          Gerencie os dados da sua empresa, configurações fiscais e identidade visual.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Tabs defaultValue="dados-basicos" className="w-full">
            <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11">
            <TabsTrigger value="dados-basicos">Dados Básicos</TabsTrigger>
            <TabsTrigger value="mensagens">Mensagens</TabsTrigger>
            <TabsTrigger value="valores-padrao">Valores Padrão</TabsTrigger>
            <TabsTrigger value="simples">Tabela do Simples</TabsTrigger>
            <TabsTrigger value="nfe">NF-e</TabsTrigger>
            <TabsTrigger value="nfse">NFS-e</TabsTrigger>
            <TabsTrigger value="nfce">NFC-e</TabsTrigger>
            <TabsTrigger value="contador">Contador</TabsTrigger>
            <TabsTrigger value="campos-usuarios">Campos de Usuários</TabsTrigger>
            <TabsTrigger value="imagens">Imagens e Logo</TabsTrigger>
            <TabsTrigger value="anexos">Anexos</TabsTrigger>
            </TabsList>

            <TabsContent value="dados-basicos">
            <Card>
                {isLoading ? renderLoadingSkeleton() : (
                    <>
                    <CardContent className="pt-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-1 space-y-2">
                                <Label htmlFor="codigo">Código</Label>
                                <Input id="codigo" {...register('codigo')} />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="tipo-empresa">Tipo da Empresa</Label>
                                <Controller name="tipoEmpresa" control={control} render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger id="tipo-empresa"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="matriz">Matriz</SelectItem>
                                            <SelectItem value="filial">Filial</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )} />
                            </div>
                            <div className="md:col-span-3 space-y-2">
                                <Label htmlFor="crt">CRT</Label>
                                 <Controller name="crt" control={control} render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger id="crt"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="simples_nacional">1 - Simples Nacional</SelectItem>
                                            <SelectItem value="simples_nacional_excesso">2 - Simples Nacional (excesso)</SelectItem>
                                            <SelectItem value="regime_normal">3 - Regime Normal</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )} />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="cnpj">CNPJ</Label>
                                <Input id="cnpj" {...register('cnpj')} />
                                {errors.cnpj && <p className="text-xs text-red-500 mt-1">{errors.cnpj.message}</p>}
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="ie">I.E.</Label>
                                <Input id="ie" {...register('ie')} />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="im">Inscrição Municipal</Label>
                                <Input id="im" {...register('im')} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="nome-fantasia">Nome Fantasia</Label>
                                <Input id="nome-fantasia" {...register('nomeFantasia')} />
                                {errors.nomeFantasia && <p className="text-xs text-red-500 mt-1">{errors.nomeFantasia.message}</p>}
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="razao-social">Razão Social</Label>
                                <Input id="razao-social" {...register('razaoSocial')} />
                                {errors.razaoSocial && <p className="text-xs text-red-500 mt-1">{errors.razaoSocial.message}</p>}
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="cnae">CNAE</Label>
                                <Input id="cnae" {...register('cnae')} />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="ie-st">IE ST</Label>
                                <Input id="ie-st" {...register('ieSt')} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="cep">CEP</Label>
                                <div className="flex items-center gap-2">
                                <Input id="cep" {...register('cep')} />
                                <Button variant="outline" size="icon" type="button"><Search className="h-4 w-4" /></Button>
                                </div>
                            </div>
                            <div className="md:col-span-5 space-y-2">
                                <Label htmlFor="endereco">Endereço</Label>
                                <Input id="endereco" {...register('endereco')} />
                            </div>
                            <div className="md:col-span-1 space-y-2">
                                <Label htmlFor="numero">Número</Label>
                                <Input id="numero" {...register('numero')} />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="complemento">Complemento</Label>
                                <Input id="complemento" {...register('complemento')} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-3 space-y-2">
                                <Label htmlFor="bairro">Bairro</Label>
                                <Input id="bairro" {...register('bairro')} />
                            </div>
                            <div className="md:col-span-3 space-y-2">
                                <Label htmlFor="cidade">Cidade</Label>
                                <Input id="cidade" {...register('cidade')} />
                            </div>
                            <div className="md:col-span-1 space-y-2">
                                <Label htmlFor="uf">UF</Label>
                                <Controller name="uf" control={control} render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger id="uf"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                        <SelectItem value="AC">AC</SelectItem><SelectItem value="AL">AL</SelectItem><SelectItem value="AP">AP</SelectItem><SelectItem value="AM">AM</SelectItem><SelectItem value="BA">BA</SelectItem><SelectItem value="CE">CE</SelectItem><SelectItem value="DF">DF</SelectItem><SelectItem value="ES">ES</SelectItem><SelectItem value="GO">GO</SelectItem><SelectItem value="MA">MA</SelectItem><SelectItem value="MT">MT</SelectItem><SelectItem value="MS">MS</SelectItem><SelectItem value="MG">MG</SelectItem><SelectItem value="PA">PA</SelectItem><SelectItem value="PB">PB</SelectItem><SelectItem value="PR">PR</SelectItem><SelectItem value="PE">PE</SelectItem><SelectItem value="PI">PI</SelectItem><SelectItem value="RJ">RJ</SelectItem><SelectItem value="RN">RN</SelectItem><SelectItem value="RS">RS</SelectItem><SelectItem value="RO">RO</SelectItem><SelectItem value="RR">RR</SelectItem><SelectItem value="SC">SC</SelectItem><SelectItem value="SP">SP</SelectItem><SelectItem value="SE">SE</SelectItem><SelectItem value="TO">TO</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )} />
                            </div>
                            <div className="md:col-span-5 space-y-2">
                                <Label htmlFor="responsavel">Responsável</Label>
                                <Input id="responsavel" {...register('responsavel')} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="email">E-mail</Label>
                                <Input id="email" type="email" {...register('email')} />
                                {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="telefone">Telefone</Label>
                                <Input id="telefone" {...register('telefone')} />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="fax">Fax</Label>
                                <Input id="fax" {...register('fax')} />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="crt-issqn">CRT ISSQN</Label>
                                <Controller name="crtIssqn" control={control} render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger id="crt-issqn"><SelectValue placeholder="Selecione..."/></SelectTrigger>
                                        <SelectContent>
                                        <SelectItem value="nenhum">Nenhum</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )} />
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="flex justify-end gap-2">
                        <Button variant="outline" type="button" onClick={() => reset(empresa)}>Cancelar</Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Salvar Alterações
                        </Button>
                    </CardFooter>
                    </>
                )}
            </Card>
            </TabsContent>
            <TabsContent value="mensagens"><PlaceholderTab title="Mensagens" /></TabsContent>
            <TabsContent value="valores-padrao"><PlaceholderTab title="Valores Padrão" /></TabsContent>
            <TabsContent value="simples"><TabelaSimplesTab /></TabsContent>
            <TabsContent value="nfe"><PlaceholderTab title="NF-e" /></TabsContent>
            <TabsContent value="nfse"><PlaceholderTab title="NFS-e" /></TabsContent>
            <TabsContent value="nfce"><PlaceholderTab title="NFC-e" /></TabsContent>
            <TabsContent value="contador"><PlaceholderTab title="Contador" /></TabsContent>
            <TabsContent value="campos-usuarios"><PlaceholderTab title="Campos de Usuários" /></TabsContent>
            <TabsContent value="imagens">
              <Card>
                <CardHeader>
                  <CardTitle>Identidade Visual</CardTitle>
                  <CardDescription>Gerencie o logotipo oficial e as imagens da sua empresa para relatórios e telas do sistema.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  <div className="p-6 border-2 border-dashed rounded-xl space-y-6">
                      <div className="flex items-center gap-4">
                          <div className="bg-primary/10 p-3 rounded-lg">
                              <ImageIcon className="h-6 w-6 text-primary" />
                          </div>
                          <h3 className="text-xl font-bold font-headline">Logotipo da Empresa</h3>
                      </div>
                      
                       <div className="space-y-4">
                          <Label htmlFor="logoUrl">URL do Logotipo</Label>
                          <div className="flex items-center gap-2">
                              <Input id="logoUrl" {...register('logoUrl')} placeholder="Nenhum logotipo carregado"/>
                              <input
                                  type="file"
                                  ref={logoInputRef}
                                  onChange={handleLogoUpload}
                                  className="hidden"
                                  accept="image/png, image/jpeg, image/webp"
                              />
                              <Button
                                  variant="secondary"
                                  type="button"
                                  onClick={() => logoInputRef.current?.click()}
                                  disabled={isUploadingLogo}
                              >
                                  {isUploadingLogo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4"/>}
                                  {isUploadingLogo ? 'Carregando...' : 'Carregar Imagem'}
                              </Button>
                          </div>
                          <p className="text-xs text-muted-foreground italic">Recomendado: Fundo transparente (PNG) e formato retangular ou quadrado.</p>
                      </div>
                      
                      {logoUrl && (
                          <div className="flex flex-col items-center gap-4 pt-4 border-t">
                              <p className="text-xs font-bold uppercase text-muted-foreground">Pré-visualização</p>
                              <div className="relative w-64 h-32 rounded-lg overflow-hidden border bg-white shadow-sm flex items-center justify-center p-4">
                                  <img 
                                    src={logoUrl} 
                                    alt="Logo da Empresa" 
                                    className="max-w-full max-h-full object-contain"
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).src = 'https://placehold.co/200x100?text=Logo+Inexistente';
                                    }}
                                  />
                              </div>
                          </div>
                      )}
                  </div>

                  <div className="p-6 border rounded-xl space-y-4 opacity-60 grayscale bg-muted/20 cursor-not-allowed">
                    <h3 className="font-bold text-foreground flex items-center gap-2">
                        <Search className="h-4 w-4"/> Imagem de Fundo (Breve)
                    </h3>
                     <div className="flex items-center space-x-2">
                        <Checkbox id="usar-imagem-fundo-disabled" disabled />
                        <Label htmlFor="usar-imagem-fundo-disabled" className="font-normal">Usar imagem de fundo na área de trabalho</Label>
                    </div>
                     <div className="space-y-2">
                        <Label>Imagem</Label>
                        <div className="flex items-center gap-2">
                            <Input disabled placeholder="Recurso em desenvolvimento"/>
                            <Button variant="outline" size="icon" type="button" disabled><Upload className="h-4 w-4"/></Button>
                        </div>
                    </div>
                  </div>

                </CardContent>
                 <CardFooter className="flex justify-end gap-2">
                    <Button variant="outline" type="button" onClick={() => reset(empresa)}>Cancelar</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Salvar Alterações
                    </Button>
                </CardFooter>
              </Card>
            </TabsContent>
            <TabsContent value="anexos"><PlaceholderTab title="Anexos" /></TabsContent>
        </Tabs>
      </form>
    </div>
  );
}
