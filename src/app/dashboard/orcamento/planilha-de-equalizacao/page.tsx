'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Loader2,
  Plus,
  Trash2,
  Trophy,
  Sparkles,
  Wand,
  Tag,
  Save,
  ShoppingBag,
} from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Obra, CentroDeCusto, Insumo, Pessoa } from '@/lib/types';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

// Mock data for initial structure
interface Supplier {
  id: string;
  name: string;
}
interface QuoteItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  prices: Record<string, number | null>; // supplierId: price
}

export default function PlanilhaDeEqualizacaoPage() {
  const firestore = useFirestore();

  const { data: obrasData, isLoading: isLoadingObras } = useCollection<Obra>(
    React.useMemo(() => collection(firestore, 'db_obras'), [firestore])
  );
  const { data: centrosData, isLoading: isLoadingCentros } =
    useCollection<CentroDeCusto>(
      React.useMemo(() => collection(firestore, 'db_centrodecusto'), [firestore])
    );
    
  // State for the page
  const [suppliers, setSuppliers] = React.useState<Supplier[]>([]);
  const [items, setItems] = React.useState<QuoteItem[]>([]);


  const handleAddSupplier = () => {
    // This would open a dialog to select a supplier
    const newSupplierId = `fornecedor_${suppliers.length + 1}`;
    setSuppliers(prev => [...prev, { id: newSupplierId, name: `Fornecedor ${suppliers.length + 1}` }]);
  };
  
   const handleAddInsumo = () => {
    // This would open a dialog to select an insumo
    setItems(prev => [...prev, {
      id: `item_${items.length + 1}`,
      description: `Novo Insumo ${items.length + 1}`,
      quantity: 1,
      unit: 'un',
      prices: suppliers.reduce((acc, s) => ({...acc, [s.id]: null}), {})
    }]);
  };

  const handleAddManualLine = () => {
     setItems(prev => [...prev, {
      id: `manual_${items.length + 1}`,
      description: `Linha Manual ${items.length + 1}`,
      quantity: 1,
      unit: 'vb',
      prices: suppliers.reduce((acc, s) => ({...acc, [s.id]: null}), {})
    }]);
  };
  
  const getBestPriceForItem = (item: QuoteItem) => {
    const validPrices = Object.values(item.prices).filter(p => p !== null && p > 0) as number[];
    if (validPrices.length === 0) return null;
    return Math.min(...validPrices);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">
          Planilha de Equalização
        </h1>
      </div>

      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle>Cabeçalho da Cotação</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="obra">Obra *</Label>
            <Select>
              <SelectTrigger id="obra" disabled={isLoadingObras}>
                <SelectValue placeholder="Selecione a obra..." />
              </SelectTrigger>
              <SelectContent>
                {obrasData?.map((obra) => (
                  <SelectItem key={obra.id} value={obra.id}>
                    {obra.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="centro-custo">Centro de Custo (Opcional)</Label>
            <Select>
              <SelectTrigger id="centro-custo" disabled={isLoadingCentros}>
                <SelectValue placeholder="Selecione o centro de custo..." />
              </SelectTrigger>
              <SelectContent>
                {centrosData?.map((centro) => (
                  <SelectItem key={centro.id} value={centro.id}>
                    {centro.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats and AI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Melhor Proposta Total
            </CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">R$ 0,00</div>
            <p className="text-xs text-muted-foreground">N/D</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Economia Potencial</CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">R$ 0,00</div>
            <p className="text-xs text-muted-foreground">
              Diferença entre a melhor e a pior proposta
            </p>
          </CardContent>
        </Card>
      </div>
      
      {/* Equalization Table */}
       <Card>
        <CardHeader>
          <CardTitle>Quadro de Equalização</CardTitle>
          <CardDescription>
            Adicione ou remova insumos e fornecedores para montar sua cotação.
          </CardDescription>
           <div className="flex items-center gap-2 pt-4">
              <Button variant="outline" size="sm" onClick={handleAddInsumo}><Plus className="mr-2 h-4 w-4" />Adicionar Insumo</Button>
              <Button variant="outline" size="sm" onClick={handleAddManualLine}><Plus className="mr-2 h-4 w-4" />Inserir Linha Manual</Button>
              <Button variant="outline" size="sm" onClick={handleAddSupplier}><Plus className="mr-2 h-4 w-4" />Adicionar Fornecedor</Button>
            </div>
        </CardHeader>
        <CardContent>
          <ScrollArea>
             <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[250px] sticky left-0 bg-background z-10">Descrição do Produto</TableHead>
                    <TableHead className="min-w-[80px]">Qtde.</TableHead>
                    <TableHead className="min-w-[80px]">Unid.</TableHead>
                    {suppliers.map(supplier => (
                      <TableHead key={supplier.id} className="min-w-[150px] text-center">{supplier.name}</TableHead>
                    ))}
                    <TableHead className="min-w-[150px] text-right text-green-600">Compra Ideal (Melhor Preço)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4 + suppliers.length} className="h-24 text-center">
                        Nenhum insumo adicionado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map(item => {
                      const bestPrice = getBestPriceForItem(item);
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium sticky left-0 bg-background z-10">{item.description}</TableCell>
                          <TableCell><Input type="number" defaultValue={item.quantity} className="h-8 w-20" /></TableCell>
                          <TableCell>{item.unit}</TableCell>
                          {suppliers.map(supplier => (
                            <TableCell key={supplier.id}>
                              <Input type="number" step="0.01" placeholder="0,00" className="h-8 text-right" />
                            </TableCell>
                          ))}
                          <TableCell className="text-right font-semibold text-green-600">
                             {bestPrice !== null ? bestPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'N/A'}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                 <TableRow className="bg-muted/50 font-bold">
                    <TableCell colSpan={3} className="text-right sticky left-0 bg-muted/50 z-10">Valor Total</TableCell>
                    {suppliers.map(supplier => (
                        <TableCell key={supplier.id} className="text-right">R$ 0,00</TableCell>
                    ))}
                    <TableCell className="text-right">R$ 0,00</TableCell>
                </TableRow>
                <TableRow>
                    <TableCell colSpan={3} className="text-right sticky left-0 bg-background z-10">Desconto Geral</TableCell>
                    {suppliers.map(supplier => (
                        <TableCell key={supplier.id}><Input type="number" placeholder="0,00" className="h-8 text-right"/></TableCell>
                    ))}
                    <TableCell></TableCell>
                </TableRow>
                 <TableRow className="bg-muted/50 font-bold">
                    <TableCell colSpan={3} className="text-right sticky left-0 bg-muted/50 z-10">Valor Líquido</TableCell>
                    {suppliers.map(supplier => (
                        <TableCell key={supplier.id} className="text-right">R$ 0,00</TableCell>
                    ))}
                    <TableCell className="text-right">R$ 0,00</TableCell>
                </TableRow>
                <TableRow>
                    <TableCell colSpan={3} className="text-right sticky left-0 bg-background z-10">Condição de Pagamento</TableCell>
                    {suppliers.map(supplier => (
                        <TableCell key={supplier.id}><Input placeholder="Ex: 30 DDL" className="h-8"/></TableCell>
                    ))}
                    <TableCell></TableCell>
                </TableRow>
                 <TableRow>
                    <TableCell colSpan={3} className="text-right sticky left-0 bg-background z-10">Prazo de Entrega (dias)</TableCell>
                    {suppliers.map(supplier => (
                        <TableCell key={supplier.id}><Input type="number" placeholder="0" className="h-8"/></TableCell>
                    ))}
                    <TableCell></TableCell>
                </TableRow>
              </Table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </CardContent>
      </Card>


      {/* Footer Actions */}
      <div className="flex justify-between items-center">
        <Button variant="outline">
          <Save className="mr-2 h-4 w-4" /> Salvar Cotação
        </Button>
        <Button>
          <ShoppingBag className="mr-2 h-4 w-4" /> Gerar Pedido de Compra
        </Button>
      </div>
    </div>
  );
}
