import Link from "next/link";
import {SiteShell,PageIntro} from "@/components/SiteShell";
const stages=[["01","Descobrir","Explore o catálogo por área ou procure directamente o serviço de que precisa."],["02","Solicitar","Preencha o formulário com os dados essenciais. Não precisa de criar uma conta."],["03","Dimensionar","A equipa ACJL analisa a necessidade, o volume de trabalho e a documentação."],["04","Proposta e execução","Receba o âmbito, honorários, prazo e condições antes de confirmar a contratação."],["05","Acompanhar","Utilize a referência do pedido para falar com a equipa e acompanhar o processo."]];
export default function How(){return <SiteShell><div className="how-page">
  <PageIntro eyebrow="COMO FUNCIONA" title="Um processo claro, do pedido à execução." description="O BalcaoExpress organiza o primeiro contacto e encaminha cada necessidade para análise da equipa ACJL."/>
  <section className="section"><div className="wrap">
    <div className="how-layout"><div className="how-lead"><span className="eyebrow">SIMPLES E TRANSPARENTE</span><h2>Da primeira necessidade à proposta certa.</h2><p>O processo começa com informação essencial. A ACJL confirma consigo os detalhes antes de qualquer contratação.</p><Link className="button dark" href="/catalogo">Ver serviços disponíveis →</Link></div>
      <ol className="how-timeline">{stages.map(s=><li key={s[0]}><span className="how-number">{s[0]}</span><div><h3>{s[1]}</h3><p>{s[2]}</p></div></li>)}</ol>
    </div>
    <div className="how-notice"><strong>Sem compromisso inicial</strong><p>O envio do pedido não cria obrigação de contratação. O trabalho só avança depois de o âmbito, os honorários e as condições serem apresentados e aceites.</p></div>
  </div></section>
</div></SiteShell>}