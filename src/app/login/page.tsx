import { redirect } from 'next/navigation';

// Esta página não é mais necessária com o login anônimo automático.
// Redireciona para a página inicial para acionar o fluxo de login.
export default function LoginPage() {
  redirect('/');
}
