import { redirect } from 'next/navigation';

// This page's content has been moved to the new reports section.
// This redirect ensures any old links or bookmarks still work.
export default function ResumoFinanceiroRedirectPage() {
  redirect('/dashboard/reports/financeiro/fluxo-de-caixa');
}
