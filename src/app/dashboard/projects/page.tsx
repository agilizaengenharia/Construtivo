import { redirect } from 'next/navigation';

// Esta página foi mantida para redirecionar para a nova estrutura de "Obras".
export default function OldProjectsPage() {
  redirect('/dashboard/obras');
}
