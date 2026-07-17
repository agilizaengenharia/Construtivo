'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Building2, TrendingUp } from "lucide-react";
import type { Obra } from "@/lib/types";

export function ObrasStats({ obras }: { obras: Obra[] }) {
  const totalObras = obras.length;
  
  const valorTotalContratos = obras.reduce((acc, p) => acc + (p.budget || 0), 0);

  const stats = [
    { title: "Total de Obras", value: totalObras, icon: Building2, formatAsCurrency: false },
    { title: "Valor Total dos Contratos", value: valorTotalContratos, icon: TrendingUp, formatAsCurrency: true },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {stats.map((stat, index) => (
        <Card key={index}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div 
              className={`text-2xl font-bold font-headline`}
            >
              {stat.formatAsCurrency 
                ? stat.value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                : stat.value
              }
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
