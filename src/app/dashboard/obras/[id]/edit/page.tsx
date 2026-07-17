'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditObraForm } from '@/components/obras/edit-obra-form';
import { useParams } from 'next/navigation';

export default function EditObraPage() {
  const params = useParams();
  const id = params.id as string;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" asChild className="text-muted-foreground">
          <Link href={`/dashboard/obras/${id}`}>
            <ChevronLeft className="mr-2 h-4 w-4" />
            Voltar para a Obra
          </Link>
        </Button>
      </div>

      <div className="px-1 py-4 sm:px-6">
        <h1 className="text-2xl font-bold font-headline mb-1">Editar Obra</h1>
        <p className="text-sm text-muted-foreground">Atualize os detalhes do projeto de construção.</p>
      </div>

      <div className="sm:px-6">
        <EditObraForm obraId={id} />
      </div>
    </div>
  );
}
