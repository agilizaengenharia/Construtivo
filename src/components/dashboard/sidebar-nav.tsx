'use client';

import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  FolderKanban,
  Archive,
  ArrowDownCircle,
  ArrowUpCircle,
  Wrench,
  ChevronDown,
  Users,
  DollarSign,
  BarChart,
  Receipt,
  ArrowRightLeft,
  Landmark,
  Tags,
  HandCoins,
  FileText,
  CreditCard,
  Banknote,
  ListTodo,
  Briefcase,
  Bot,
  Clock,
  Star,
  Calculator,
  AreaChart,
  ClipboardList,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const menuItems = [
  { href: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  { href: '/dashboard/obras', label: 'Obras', icon: FolderKanban },
];

const orcamentoMenuItems = [
    { href: '/dashboard/orcamento/composicao-de-servico', label: 'Composição de Serviço', icon: Wrench },
    { href: '/dashboard/cadastros/insumos', label: 'Insumos', icon: Archive },
    { href: '/dashboard/orcamento/planilha-de-equalizacao', label: 'Planilha de Equalização', icon: BarChart },
    { href: '/dashboard/orcamento/atualizacao-de-precos', label: 'Atualização de Preços', icon: DollarSign },
    { href: '/dashboard/orcamento/gerador-de-proposta', label: 'Gerador de Proposta', icon: FileText },
];

const financeiroMenuItems = [
    { href: '/dashboard/financeiro/extrato', label: 'Extrato', icon: Receipt },
    { href: '/dashboard/financeiro/contas-a-pagar', label: 'Contas a Pagar', icon: ArrowDownCircle },
    { href: '/dashboard/financeiro/contas-a-receber', label: 'Contas a Receber', icon: ArrowUpCircle },
    { href: '/dashboard/financeiro/transferencias', label: 'Transferências', icon: ArrowRightLeft },
    { href: '/dashboard/financeiro/impostos', label: 'Gestão de Impostos', icon: Landmark },
];

const financeiroReports = [
    { href: '/dashboard/reports/financeiro/resumo-obra', label: 'Resumo por Obra', icon: ClipboardList },
    { href: '/dashboard/reports/financeiro/dre-gerencial', label: 'DRE Gerencial', icon: BarChart },
    { href: '/dashboard/reports/financeiro/fluxo-de-caixa', label: 'Fluxo de Caixa', icon: ArrowRightLeft },
    { href: '/dashboard/reports/financeiro/aging-list', label: 'Contas a Pagar/Receber', icon: Clock },
    { href: '/dashboard/reports/financeiro/margem-de-contribuicao', label: 'Margem de Contribuição', icon: Receipt },
];
const engenhariaReports = [
    { href: '/dashboard/reports/engenharia/curva-s', label: 'Curva S', icon: AreaChart },
    { href: '/dashboard/reports/engenharia/rdo-digital', label: 'RDO Digital', icon: FileText },
    { href: '/dashboard/reports/engenharia/indicadores-qualidade', label: 'Indicadores de Qualidade', icon: Star },
    { href: '/dashboard/reports/engenharia/spi-cpi', label: 'Índices SPI/CPI', icon: Calculator },
];
const gerencialReports = [
    { href: '/dashboard/reports/gerencial/dashboard-executivo', label: 'Dashboard Executivo', icon: LayoutDashboard },
    { href: '/dashboard/reports/gerencial/roi-por-projeto', label: 'ROI por Projeto', icon: TrendingUp },
    { href: '/dashboard/reports/gerencial/acerto-contas', label: 'Acerto de Contas', icon: Receipt },
    { href: '/dashboard/reports/gerencial/headcount-turnover', label: 'Headcount & Turnover', icon: Users },
];


const cadastrosMenuItems = [
    { href: '/dashboard/cadastros/pessoas', label: 'Pessoas', icon: Users },
    { href: '/dashboard/cadastros/categorias', label: 'Categorias', icon: Tags },
    { href: '/dashboard/cadastros/centros-de-custo', label: 'Centros de Custo', icon: HandCoins },
    { href: '/dashboard/cadastros/condicoes-de-pagamento', label: 'Condições de Pgto.', icon: FileText },
    { href: '/dashboard/cadastros/contas-bancarias', label: 'Contas Bancárias', icon: CreditCard },
    { href: '/dashboard/cadastros/formas-de-pagamento', label: 'Formas de Pagamento', icon: Banknote },
    { href: '/dashboard/cadastros/servicos', label: 'Serviços', icon: Briefcase },
    { href: '/dashboard/cadastros/tipos-de-cadastro', label: 'Tipos de Cadastro', icon: ListTodo },
].sort((a, b) => a.label.localeCompare(b.label));

const toolsMenuItems = [
    { href: '/dashboard/ferramentas/importador', label: 'Importador', icon: Wrench },
    { href: '/dashboard/ferramentas/minha-empresa', label: 'Minha Empresa', icon: Briefcase },
    { href: '/dashboard/budget-ai', label: 'Orçamento com IA', icon: Bot },
];

const rhMenuItems = [
    { href: '/dashboard/rh/quadro-de-funcionarios', label: 'Quadro de Funcionários', icon: Users },
    { href: '/dashboard/rh/controle-de-ponto', label: 'Controle de Ponto', icon: Clock },
    { href: '/dashboard/rh/jornadas-de-trabalho', label: 'Jornadas de Trabalho', icon: Clock },
    { href: '/dashboard/rh/avaliacoes', label: 'Avaliações', icon: Star },
    { href: '/dashboard/rh/gestao-de-inss', label: 'Gestão de INSS', icon: Landmark },
];

export function SidebarNav() {
  const pathname = usePathname();
  const isFinanceiroActive = pathname.startsWith('/dashboard/financeiro');
  const isCadastroActive = pathname.startsWith('/dashboard/cadastros');
  const isFerramentasActive = pathname.startsWith('/dashboard/ferramentas') || pathname.startsWith('/dashboard/budget-ai');
  const isRhActive = pathname.startsWith('/dashboard/rh');
  const isOrcamentoActive = pathname.startsWith('/dashboard/orcamento') || pathname.startsWith('/dashboard/cadastros/insumos');
  const isRelatoriosActive = pathname.startsWith('/dashboard/reports');


  return (
    <SidebarMenu>
      {menuItems.map((item) => (
        <SidebarMenuItem key={item.href}>
          <Link href={item.href} passHref>
            <SidebarMenuButton
              isActive={pathname.startsWith(item.href) && (item.href !== '/dashboard' || pathname === '/dashboard' || pathname.startsWith('/dashboard/reports/gerencial/dashboard-executivo'))}
              tooltip={item.label}
            >
              <item.icon />
              <span>{item.label}</span>
            </SidebarMenuButton>
          </Link>
        </SidebarMenuItem>
      ))}

      <Collapsible asChild defaultOpen={isFinanceiroActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isFinanceiroActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <DollarSign/>
                        <span>Financeiro</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <ul className="flex flex-col gap-1 py-1">
                    {financeiroMenuItems.map(item => (
                        <li key={item.href}>
                             <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                    {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>
      
      <Collapsible asChild defaultOpen={isOrcamentoActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isOrcamentoActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <Calculator/>
                        <span>Orçamento</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <ul className="flex flex-col gap-1 py-1">
                    {orcamentoMenuItems.map(item => (
                        <li key={item.href}>
                             <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                     {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>
      
      <Collapsible asChild defaultOpen={isRhActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isRhActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <Users/>
                        <span>RH</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <ul className="flex flex-col gap-1 py-1">
                    {rhMenuItems.map(item => (
                        <li key={item.href}>
                             <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                     {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>

      <Collapsible asChild defaultOpen={isCadastroActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isCadastroActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <Archive/>
                        <span>Cadastros</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <ul className="flex flex-col gap-1 py-1">
                    <li>
                        <Link href="/dashboard/cadastros/visao-geral" passHref>
                            <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname === '/dashboard/cadastros/visao-geral'}>
                                <span>Visão Geral</span>
                            </SidebarMenuButton>
                        </Link>
                    </li>
                    {cadastrosMenuItems.map(item => (
                        <li key={item.href}>
                             <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                    {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>
      
       <Collapsible asChild defaultOpen={isRelatoriosActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isRelatoriosActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <AreaChart/>
                        <span>Relatórios</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <div className="text-xs font-semibold text-sidebar-foreground/70 px-2 py-1 mt-2">Financeiro</div>
                <ul className="flex flex-col gap-1 py-1">
                    {financeiroReports.sort((a,b) => a.label.localeCompare(b.label)).map(item => (
                        <li key={item.href}>
                            <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                    {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="text-xs font-semibold text-sidebar-foreground/70 px-2 py-1 mt-2">Engenharia</div>
                <ul className="flex flex-col gap-1 py-1">
                    {engenhariaReports.map(item => (
                        <li key={item.href}>
                            <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                    {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="text-xs font-semibold text-sidebar-foreground/70 px-2 py-1 mt-2">Gerencial</div>
                <ul className="flex flex-col gap-1 py-1">
                    {gerencialReports.map(item => (
                        <li key={item.href}>
                            <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname.startsWith(item.href)}>
                                    {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>
      
      <Collapsible asChild defaultOpen={isFerramentasActive}>
          <SidebarMenuItem className="flex-col items-start px-2">
            <CollapsibleTrigger asChild>
                <SidebarMenuButton
                isActive={isFerramentasActive}
                className="w-full justify-between pr-2"
                >
                    <div className='flex items-center gap-2'>
                        <Wrench/>
                        <span>Ferramentas</span>
                    </div>
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full pl-4 mt-1">
                <ul className="flex flex-col gap-1 py-1">
                    {toolsMenuItems.map(item => (
                        <li key={item.href}>
                             <Link href={item.href} passHref>
                                <SidebarMenuButton variant="ghost" size="sm" className="w-full justify-start" isActive={pathname === item.href}>
                                     {item.icon && <item.icon className="h-4 w-4" />}
                                    <span>{item.label}</span>
                                </SidebarMenuButton>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CollapsibleContent>
          </SidebarMenuItem>
      </Collapsible>

    </SidebarMenu>
  );
}
