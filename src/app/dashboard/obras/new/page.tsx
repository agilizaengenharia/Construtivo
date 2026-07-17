
'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CreateObraForm } from '@/components/obras/create-obra-form';

export default function NewObraPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" asChild className="text-muted-foreground">
          <Link href="/dashboard/obras">
            <ChevronLeft className="mr-2 h-4 w-4" />
            Voltar para Obras
          </Link>
        </Button>
      </div>

      <div className="px-1 py-4 sm:px-6">
        <h1 className="text-2xl font-bold font-headline mb-1">Cadastrar Nova Obra</h1>
        <p className="text-sm text-muted-foreground">Preencha os detalhes do projeto de construção.</p>
      </div>

      <div className="sm:px-6">
        <CreateObraForm />
      </div>
    </div>
  );
}
