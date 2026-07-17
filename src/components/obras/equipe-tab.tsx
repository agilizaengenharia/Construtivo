'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { Obra } from "@/lib/types";
import { UserPlus } from "lucide-react";

interface EquipeTabProps {
  obra: Obra;
}

export function EquipeTab({ obra }: EquipeTabProps) {
  const members = obra.members ? Object.entries(obra.members) : [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
            <div>
                <CardTitle className="font-headline">Equipe da Obra</CardTitle>
                <CardDescription>Pessoas com acesso a este projeto.</CardDescription>
            </div>
            <Button variant="outline"><UserPlus className="mr-2 h-4 w-4" /> Convidar Membro</Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Função</TableHead>
                        <TableHead>ID do Usuário</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {members.length > 0 ? (
                        members.map(([uid, role]) => (
                            <TableRow key={uid}>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar>
                                            <AvatarFallback>{/* Placeholder */ 'U'}</AvatarFallback>
                                        </Avatar>
                                        <span className="font-medium">Usuário (Nome não disponível)</span>
                                    </div>
                                </TableCell>
                                <TableCell className="capitalize">{role}</TableCell>
                                <TableCell className="font-mono text-xs text-muted-foreground">{uid}</TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={3} className="h-24 text-center">
                                Nenhum membro na equipe.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </CardContent>
    </Card>
  );
}
