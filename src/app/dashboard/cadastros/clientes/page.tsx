import { redirect } from 'next/navigation';

export default function ClientesRedirectPage() {
  redirect('/dashboard/cadastros/pessoas');
}
