'use client';

import { Building2, Loader2 } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Empresa } from '@/lib/types';
import * as React from 'react';

export function Logo() {
  const firestore = useFirestore();
  const empresaQuery = React.useMemo(() => collection(firestore, 'db_empresa'), [firestore]);
  const { data: empresaData, isLoading } = useCollection<Empresa>(empresaQuery);
  const empresa = empresaData?.[0];
  const [imageError, setImageError] = React.useState(false);

  return (
    <div className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
      <div className="bg-primary text-primary-foreground p-1.5 rounded-lg overflow-hidden flex items-center justify-center min-w-[2.5rem] min-h-[2.5rem]">
        {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
        ) : (empresa?.logoUrl && !imageError) ? (
            <img 
              src={empresa.logoUrl} 
              alt={empresa.nomeFantasia} 
              className="max-w-full max-h-8 object-contain" 
              onError={() => setImageError(true)}
            />
        ) : (
            <Building2 className="h-6 w-6" />
        )}
      </div>
      <h1 className="text-xl font-black font-headline text-inherit transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 truncate">
        {empresa?.nomeFantasia || 'ConstruControl'}
      </h1>
    </div>
  );
}
