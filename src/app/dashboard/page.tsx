import { redirect } from 'next/navigation';

export default function DashboardPage() {
  // Redirect to the new main executive dashboard
  redirect('/dashboard/reports/gerencial/dashboard-executivo');
}
