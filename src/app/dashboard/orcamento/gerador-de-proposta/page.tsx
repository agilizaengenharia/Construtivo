
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  FileText, 
  User, 
  MapPin, 
  ShieldCheck, 
  TrendingUp,
  PlusCircle,
  Edit3,
  Upload,
  Image as ImageIcon,
  Printer,
  Check,
  ChevronRight,
  Loader2
} from 'lucide-react';
import { useFirestore, useCollection } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Empresa } from '@/lib/types';

export default function GeradorDePropostaPage() {
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [logoImage, setLogoImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const firestore = useFirestore();
  const empresaQuery = useMemo(() => collection(firestore, 'db_empresa'), [firestore]);
  const { data: empresaData, isLoading: isLoadingEmpresa } = useCollection<Empresa>(empresaQuery);
  const empresa = empresaData?.[0];

  useEffect(() => {
    if (empresa?.logoUrl) {
      setLogoImage(empresa.logoUrl);
    }
  }, [empresa]);

  const [clientData, setClientData] = useState({
    name: 'Hospital Maringá',
    address: 'Hospital Maringá - Setores de Esterilização e Lactário',
    email: 'comercial@hospitalmaringa.com.br',
    phone: '',
    project: 'Adequação Técnica da Sala de Esterilização e Lactário',
    validity: '10 dias úteis',
    deadline: 'Conforme Cronograma Técnico Estabelecido'
  });

  const [items, setItems] = useState([
    // SALA DE ESTERILIZAÇÃO
    { id: 1, description: 'SALA DE ESTERILIZAÇÃO: Desmonte e remoção técnica de bancadas em mármore existente, incluindo proteção de pisos e equipamentos adjacentes.', qty: 1, unitPrice: 612.50 },
    { id: 2, description: 'SALA DE ESTERILIZAÇÃO: Execução de corte técnico em alvenaria para abertura de vão estrutural destinado à instalação de Autoclave/Equipamento.', qty: 1, unitPrice: 1275.00 },
    { id: 3, description: 'SALA DE ESTERILIZAÇÃO: Abertura de vão específico para passagem de materiais (Pass-through), respeitando as cotas de ergonomia hospitalar.', qty: 1, unitPrice: 1275.00 },
    { id: 4, description: 'SALA DE ESTERILIZAÇÃO: Instalação e selagem sanitária de sistema Passacaixa em conformidade com as normas vigentes da ANVISA.', qty: 1, unitPrice: 1137.50 },
    { id: 5, description: 'SALA DE ESTERILIZAÇÃO: Recorte, ajuste fino e reinstalação de mármore interno para adequação ao novo layout operacional.', qty: 1, unitPrice: 1662.50 },
    { id: 6, description: 'SALA DE ESTERILIZAÇÃO: Recomposição de revestimento cerâmico em áreas intervencionadas, mantendo o padrão estético e de higienização.', qty: 1, unitPrice: 1050.00 },
    { id: 7, description: 'SALA DE ESTERILIZAÇÃO: Pintura técnica de alta resistência em área interna de instalação de máquinas com tinta epóxi lavável.', qty: 1, unitPrice: 1400.00 },
    { id: 8, description: 'SALA DE ESTERILIZAÇÃO: Perfuração de laje com equipamento diamantado para passagem de infraestrutura hidráulica e de drenagem.', qty: 1, unitPrice: 700.00 },
    { id: 9, description: 'SALA DE ESTERILIZAÇÃO: Perfuração em alvenaria para passagem de infraestrutura elétrica e redes de dados/controle.', qty: 1, unitPrice: 700.00 },
    { id: 10, description: 'SALA DE ESTERILIZAÇÃO: Execução de boneca e fechamentos em gesso acartonado (Drywall) para ocultação de instalações técnicas.', qty: 1, unitPrice: 875.00 },
    { id: 11, description: 'SALA DE ESTERILIZAÇÃO: Pintura geral de acabamento com tinta acrílica hospitalar bactericida em tons padrão da instituição.', qty: 1, unitPrice: 525.00 },
    { id: 12, description: 'SALA DE ESTERILIZAÇÃO: Desmonte de conjunto de porta de giro existente, batentes e ferragens com destinação adequada de resíduos.', qty: 1, unitPrice: 437.50 },
    { id: 13, description: 'SALA DE ESTERILIZAÇÃO: Fornecimento e montagem de porta de correr para otimização de fluxo em área restrita, incluindo ferragens em aço inox.', qty: 1, unitPrice: 4112.50 },
    { id: 14, description: 'SALA DE ESTERILIZAÇÃO: Limpeza técnica pós-obra, remoção de entulho e transporte para bota-fora licenciado com emissão de guia.', qty: 1, unitPrice: 840.00 },
    
    // LACTÁRIO
    { id: 15, description: 'LACTÁRIO: Adequação estrutural para abertura de novo vão de porta em área de Lactário, seguindo rigorosos protocolos de contenção de pó.', qty: 1, unitPrice: 1575.00 },
    { id: 16, description: 'LACTÁRIO: Remoção controlada de forro de gesso para acesso a infraestrutura superior e adequação de layout.', qty: 1, unitPrice: 650.00 },
    { id: 17, description: 'LACTÁRIO: Gestão de resíduos sólidos classe A/B (gesso) com descarte em local apropriado e documentado.', qty: 1, unitPrice: 550.00 },
    { id: 18, description: 'LACTÁRIO: Pintura completa de tetos e paredes do Lactário com tinta antimicrobiana de alto desempenho.', qty: 1, unitPrice: 1650.00 },
  ]);

  const [notes, setNotes] = useState('Observações Técnicas: A Agiliza Engenharia garante o cumprimento integral das normas de biossegurança (RDC-50 ANVISA) e isolamento de área durante a execução. O descarte de resíduos será realizado conforme regulamentação municipal vigente.');

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setLogoImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const triggerFileInput = () => {
    if (!isPreviewMode && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  useEffect(() => {
    const handleAfterPrint = () => setIsPreviewMode(false);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const subtotal = useMemo(() => items.reduce((acc, item) => acc + (item.qty * item.unitPrice), 0), [items]);

  const updateItem = (id: number, field: string, value: any) => {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const handleStartSaveProcess = () => {
    setIsPreviewMode(true);
    setTimeout(() => {
      window.print();
    }, 1000);
  };

  if (isLoadingEmpresa) {
      return <div className="flex h-screen w-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  return (
    <div className={`min-h-screen ${isPreviewMode ? 'bg-white' : 'bg-slate-50'} font-sans text-slate-900 pb-32 transition-colors duration-500`}>
      
      {/* BARRA DE COMANDO (MODO EDIÇÃO) */}
      {!isPreviewMode && (
        <div className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-emerald-100 px-8 py-5 flex justify-between items-center print:hidden shadow-md">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-200">
               <TrendingUp className="w-6 h-6" />
            </div>
            <div>
               <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Gerador de Propostas</h3>
               <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest">{empresa?.nomeFantasia || 'Agiliza Engenharia'} x {clientData.name}</p>
            </div>
          </div>
          
          <div className="flex gap-4">
            <button 
              onClick={handleStartSaveProcess}
              className="flex items-center gap-2 px-10 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black rounded-full shadow-2xl shadow-emerald-500/30 transition-all hover:-translate-y-1 active:scale-95 group"
            >
              <Printer className="w-5 h-5" />
              IMPRIMIR / PDF
              <ChevronRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        </div>
      )}

      {/* ÁREA DA PROPOSTA (PDF) */}
      <div id="proposal-printable-area" className="proposal-container">
        {/* CABEÇALHO DA PROPOSTA */}
        <header className={`${isPreviewMode ? 'bg-white text-slate-900 py-12 border-b-4 border-emerald-600' : 'bg-[#1A1A1A] text-white py-24'} transition-all duration-1000 relative overflow-hidden`}>
          {!isPreviewMode && <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 blur-[150px] rounded-full"></div>}
          
          <div className="max-w-5xl mx-auto px-10 relative z-10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-12">
              <div className="flex items-center gap-10">
                {/* AREA LOGO */}
                <div className="relative group">
                  <input type="file" ref={fileInputRef} onChange={handleLogoUpload} accept="image/*" className="hidden" />
                  <div 
                    onClick={triggerFileInput} 
                    className={`w-36 h-36 rounded-[2rem] flex items-center justify-center p-4 shadow-2xl overflow-hidden transition-all duration-500 relative cursor-pointer ${isPreviewMode ? 'bg-white border border-slate-100' : 'bg-white/5 backdrop-blur-xl border border-white/10 hover:border-emerald-500 hover:bg-white/15'}`}
                  >
                    {logoImage ? (
                      <img src={logoImage} alt="Logo Empresa" className="w-full h-full object-contain" />
                    ) : (
                      <div className="text-center">
                          <ImageIcon className={`w-10 h-10 mx-auto mb-2 ${isPreviewMode ? 'text-slate-100' : 'text-white/20'}`} />
                          {!isPreviewMode && <span className="text-[9px] font-black text-white/40 uppercase tracking-tighter">Carregar Logo</span>}
                      </div>
                    )}
                    {!isPreviewMode && (
                      <div className="absolute inset-0 bg-emerald-600/90 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-center p-4">
                        <Upload className="w-8 h-8 mb-2" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Alterar Logo</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="text-center md:text-left">
                  <h1 className={`text-6xl font-black tracking-tighter leading-none uppercase ${isPreviewMode ? 'text-slate-900' : 'text-white'}`}>
                    {empresa?.nomeFantasia || 'AGILIZA'}
                  </h1>
                  <p className="text-emerald-500 font-black tracking-[0.6em] text-sm mt-3 uppercase italic">Engenharia de Elite</p>
                </div>
              </div>
              
              <div className={`text-center md:text-right md:border-l-4 ${isPreviewMode ? 'border-emerald-600' : 'border-emerald-500/20'} md:pl-12`}>
                <h2 className="text-4xl font-black uppercase tracking-tight mb-2">Orçamento</h2>
                <p className={`text-sm font-bold tracking-wide uppercase ${isPreviewMode ? 'text-slate-500' : 'text-slate-400'}`}>
                  {clientData.name} - Proposta Técnica
                </p>
                <div className={`mt-5 inline-flex items-center gap-3 px-4 py-2 rounded-xl border ${isPreviewMode ? 'bg-emerald-50 border-emerald-100' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                  <span className="text-[11px] font-mono text-emerald-500 font-black">REF: AG-{new Date().getFullYear()}-HM-{Math.floor(1000 + Math.random() * 9000)}</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className={`max-w-5xl mx-auto px-10 ${isPreviewMode ? 'pt-12' : '-mt-16'} relative z-20 transition-all duration-700`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            
            <div className="md:col-span-2 space-y-12">
              
              {/* DADOS TÉCNICOS */}
              <section className={`${isPreviewMode ? '' : 'bg-white rounded-[3rem] shadow-2xl shadow-slate-200 border border-slate-100 p-12'}`}>
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-[11px] font-black text-emerald-600 uppercase tracking-[0.2em] flex items-center gap-3">
                    <User className="w-4 h-4" /> Especificações do Solicitante
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="group">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Cliente Final</label>
                    {isPreviewMode ? (
                      <p className="text-2xl font-black text-slate-800 pb-1">{clientData.name}</p>
                    ) : (
                      <input 
                        className="text-2xl font-black text-slate-800 border-b-2 border-slate-50 w-full focus:ring-0 focus:border-emerald-500 outline-none transition-colors pb-1 bg-transparent"
                        value={clientData.name}
                        onChange={(e) => setClientData({...clientData, name: e.target.value})}
                      />
                    )}
                  </div>
                  <div className="group">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Designação de Obra</label>
                    {isPreviewMode ? (
                      <p className="text-2xl font-black text-slate-800 pb-1">{clientData.project}</p>
                    ) : (
                      <input 
                        className="text-2xl font-black text-slate-800 border-b-2 border-slate-50 w-full focus:ring-0 focus:border-emerald-500 outline-none transition-colors pb-1 bg-transparent"
                        value={clientData.project}
                        onChange={(e) => setClientData({...clientData, project: e.target.value})}
                      />
                    )}
                  </div>
                  <div className="md:col-span-2 group">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Endereço de Intervenção</label>
                    <div className="flex items-center gap-3">
                      <MapPin className="w-5 h-5 text-emerald-500" />
                      {isPreviewMode ? (
                        <p className="text-lg font-bold text-slate-600">{clientData.address}</p>
                      ) : (
                        <input 
                          className="text-lg font-bold text-slate-600 border-b-2 border-slate-50 w-full focus:ring-0 focus:border-emerald-500 outline-none transition-colors pb-1 bg-transparent"
                          value={clientData.address}
                          onChange={(e) => setClientData({...clientData, address: e.target.value})}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* ESCOPO DE SERVIÇOS */}
              <section className={`${isPreviewMode ? 'mt-16' : 'bg-white rounded-[3rem] shadow-2xl shadow-slate-200 border border-slate-100 overflow-hidden'}`}>
                <div className={`p-12 pb-6 flex justify-between items-center ${isPreviewMode ? 'px-0' : ''}`}>
                  <h3 className="text-[11px] font-black text-emerald-600 uppercase tracking-[0.2em] flex items-center gap-3">
                    <FileText className="w-4 h-4" /> Memória Descritiva de Engenharia
                  </h3>
                  {!isPreviewMode && (
                    <button 
                      onClick={() => setItems([...items, { id: Date.now(), description: '', qty: 1, unitPrice: 0 }])}
                      className="flex items-center gap-2 px-6 py-2.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-emerald-100 transition-colors"
                    >
                      <PlusCircle className="w-4 h-4" /> Adicionar Serviço
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className={`${isPreviewMode ? 'border-b-4 border-slate-900' : 'bg-slate-50/50 border-y border-slate-100'}`}>
                        <th className="px-12 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest w-16 text-center">Nº</th>
                        <th className="px-6 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Descrição Técnica do Serviço</th>
                        <th className="px-12 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest w-44 text-right">Valor Líquido</th>
                        {!isPreviewMode && <th className="px-8 py-6 w-12"></th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, index) => (
                        <tr key={item.id} className="group hover:bg-slate-50/30 transition-colors">
                          <td className="px-12 py-8 text-center text-xs font-mono font-black text-slate-300">{(index + 1).toString().padStart(2, '0')}</td>
                          <td className="px-6 py-8">
                            {isPreviewMode ? (
                              <p className="text-slate-800 font-bold leading-relaxed">{item.description}</p>
                            ) : (
                              <textarea 
                                className="w-full bg-transparent border-none focus:ring-0 resize-none p-0 text-slate-700 font-bold placeholder:font-normal placeholder:text-slate-300 uppercase"
                                rows={2}
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                              />
                            )}
                          </td>
                          <td className="px-12 py-8 text-right font-mono">
                           {isPreviewMode ? (
                             <span className="text-slate-900 font-black text-xl">{formatCurrency(item.qty * item.unitPrice)}</span>
                           ) : (
                             <div className="flex flex-col gap-2 items-end">
                                <input 
                                  type="number" 
                                  className="w-36 bg-slate-50 text-right rounded-xl py-2 px-3 border border-slate-100 text-sm font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                                  value={item.unitPrice}
                                  onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                />
                                <span className="text-xs font-black text-emerald-600">{formatCurrency(item.qty * item.unitPrice)}</span>
                             </div>
                           )}
                          </td>
                          {!isPreviewMode && (
                            <td className="px-8 py-8">
                              <button 
                                onClick={() => setItems(items.filter(i => i.id !== item.id))} 
                                className="text-slate-200 hover:text-red-500 transition-all transform hover:scale-125"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* NOTAS E CONDIÇÕES */}
              <section className={`${isPreviewMode ? 'mt-16' : 'bg-white rounded-[3rem] shadow-2xl shadow-slate-200 border border-slate-100 p-12'}`}>
                <h4 className="text-[11px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-6">Condições Contratuais e Prazos</h4>
                {isPreviewMode ? (
                  <div className="text-sm text-slate-700 leading-relaxed bg-emerald-50/50 border-l-8 border-emerald-500 p-10 rounded-3xl italic font-medium">
                    {notes}
                  </div>
                ) : (
                  <textarea 
                    className="w-full p-10 rounded-[2rem] bg-slate-50 border border-slate-100 focus:bg-white focus:ring-4 focus:ring-emerald-500/5 outline-none text-sm text-slate-600 min-h-[160px] font-bold uppercase"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Descreva as condições de garantia, pagamento e cronograma..."
                  />
                )}
              </section>
            </div>

            {/* COLUNA FINANCEIRA E CONVERSÃO (STICKY) */}
            <div className="space-y-12 sticky top-32 self-start transition-all duration-500 print:hidden">
              <div className={`${isPreviewMode ? 'bg-slate-50 border-2 border-slate-200' : 'bg-white border-2 border-emerald-50 shadow-2xl shadow-emerald-100/50'} rounded-[3rem] p-12 transition-all duration-1000`}>
                <h3 className="font-black text-slate-900 mb-10 flex items-center gap-3 uppercase text-xs tracking-widest">
                  <TrendingUp className="w-5 h-5 text-emerald-500" /> Resumo do Projeto
                </h3>
                
                <div className="space-y-8">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400 font-black uppercase tracking-tighter">Subtotal Líquido</span>
                    <span className="font-black text-slate-700">{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400 font-black uppercase tracking-tighter">Encargos Operacionais</span>
                    <span className="font-bold text-slate-400 italic">Incluso</span>
                  </div>
                  <div className={`pt-10 border-t-2 ${isPreviewMode ? 'border-slate-300' : 'border-emerald-100'}`}>
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-3">Valor Total Investimento</p>
                    <p className="text-5xl font-black text-slate-900 tracking-tighter leading-none">{formatCurrency(subtotal)}</p>
                  </div>
                </div>

                {!isPreviewMode && (
                  <div className="mt-12 flex flex-col gap-6">
                    <div className="flex items-center gap-5 p-6 bg-emerald-500 rounded-[2rem] text-white shadow-xl shadow-emerald-200">
                      <ShieldCheck className="w-12 h-12 opacity-40 shrink-0" />
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest leading-none mb-1">Engenharia Hospitalar</p>
                        <p className="text-xs font-bold leading-tight">Conformidade total com a norma RDC-50 ANVISA.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* MARKETING - ESCONDIDO NO PDF */}
              <div className="bg-[#1A1A1A] rounded-[3rem] p-12 text-white shadow-2xl relative overflow-hidden">
                 <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl"></div>
                 <h4 className="font-black text-lg uppercase tracking-tight mb-8 text-emerald-400 flex items-center gap-2 italic">
                   Diferencial {empresa?.nomeFantasia || 'Agiliza'}
                 </h4>
                 <ul className="space-y-6">
                   {[
                     'Garantia de estanqueidade e isolamento de poeiras',
                     'Equipe treinada para protocolos de esterilização',
                     'Uso de tintas e selantes fungicidas certificados',
                     'Execução rápida para mínimo impacto operacional'
                   ].map((text, i) => (
                     <li key={i} className="flex gap-5 text-xs font-bold leading-relaxed items-start">
                       <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 text-emerald-500" />
                       </div>
                       <span className="text-slate-300">{text}</span>
                     </li>
                   ))}
                 </ul>
              </div>
            </div>
          </div>
        </main>

        <footer className={`mt-32 py-20 border-t border-slate-100 text-center ${isPreviewMode ? 'bg-white' : 'bg-slate-50'}`}>
          <div className="max-w-5xl mx-auto px-10">
            <p className="text-[11px] font-black text-slate-300 uppercase tracking-[1em] mb-4">
              {empresa?.razaoSocial || empresa?.nomeFantasia || 'Agiliza Engenharia & Tecnologia'}
            </p>
            <p className="text-xs text-slate-400 font-bold tracking-widest uppercase italic">Referência em Soluções Técnicas de Saúde</p>
          </div>
        </footer>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print { 
          @page { size: A4; margin: 1.5cm; } 
          body, html { height: auto !important; overflow: visible !important; background: white !important; }
          
          [data-sidebar], header.sticky, .print\\:hidden, button, .z-50, aside, nav {
            display: none !important;
            visibility: hidden !important;
          }

          .proposal-container {
            display: block !important;
            visibility: visible !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }

          #proposal-printable-area, #proposal-printable-area * {
            visibility: visible !important;
          }

          main { margin-top: 0 !important; max-width: 100% !important; padding: 0 !important; } 
          section { border: none !important; box-shadow: none !important; padding: 0 !important; margin-bottom: 2rem !important; } 
          
          header { 
            border-bottom: 4px solid #059669 !important; 
            background: transparent !important; 
            color: black !important; 
            padding-top: 0 !important; 
            padding-bottom: 20px !important; 
            margin-bottom: 30px !important; 
          } 

          h1 { color: #000 !important; } 
          .bg-emerald-50, .bg-slate-50 { background-color: transparent !important; }
          input, textarea { border: none !important; background: transparent !important; pointer-events: none !important; appearance: none !important; outline: none !important; } 
          .rounded-[3rem], .rounded-[2rem], .rounded-3xl, .rounded-xl { border-radius: 0 !important; } 
          
          table { width: 100% !important; border-collapse: collapse !important; }
          th { border-bottom: 2px solid #000 !important; color: #000 !important; font-weight: 900 !important; padding: 10px !important; }
          td { border-bottom: 1px solid #f1f5f9 !important; padding: 10px !important; }
          
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}} />
    </div>
  );
}
