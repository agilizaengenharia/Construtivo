'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUser, useAuth } from '@/firebase';
import { Loader2 } from 'lucide-react';
import { signInAnonymously } from 'firebase/auth';

export default function Home() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isUserLoading) {
      return; // Aguarde o estado de autenticação ser carregado
    }

    if (user) {
      // Se o usuário já estiver logado (incluindo anônimo), redirecione para o painel
      router.replace('/dashboard');
    } else {
      // Se não houver usuário, faça o login anônimo
      signInAnonymously(auth).catch((error) => {
        console.error('Falha no login anônimo:', error);
        // Opcional: Lidar com falha no login. Por enquanto, o usuário ficará na tela de carregamento.
      });
    }
    // O onAuthStateChanged no provider irá detectar o novo usuário e acionar uma nova renderização,
    // que então redirecionará para o dashboard.
  }, [user, isUserLoading, router, auth]);

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-background">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
      <p className="mt-4 text-muted-foreground">Configurando acesso de desenvolvimento...</p>
    </div>
  );
}
