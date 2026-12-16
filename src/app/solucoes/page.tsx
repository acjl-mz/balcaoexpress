import Link from "next/link";
import {SiteShell,PageIntro} from "@/components/SiteShell";
import {solutions} from "@/lib/catalog";

export default function Solutions(){return <SiteShell><div className="solutions-page">
  <PageIntro eyebrow="SOLUÇÕES INTEGRADAS" title="Comece pelo resultado que procura." description="Se não sabe exactamente que serviço solicitar, escolha a situação que melhor descreve a necessidade da sua empresa. A ACJL ajuda a definir o âmbito adequado."/>
  <section className="section"><div className="wrap">
    <div className="solutions-intro"><span className="eyebrow">ENCONTRE O PONTO DE PARTIDA</span><p>Não precisa de conhecer o nome técnico do serviço. Comece pelo desafio da sua empresa.</p></div>
    <div className="solutions-grid">{solutions.map((s,i)=><article className="solution-card" key={s.slug}>
      <div className="solution-cardtop"><span>{s.tag}</span><b>0{i+1}</b></div><h2>{s.name}</h2><p>{s.text}</p>
      <div className="solution-includes"><strong>Esta solução pode envolver</strong><ul>{s.items.map(item=><li key={item}>{item}</li>)}</ul></div>
      <Link className="textlink" href="/contactos">{s.cta} →</Link>
    </article>)}</div>
    <div className="solutions-help"><div><span className="eyebrow light">AINDA TEM DÚVIDAS?</span><h2>Descreva o que pretende resolver.</h2><p>A equipa ACJL ajuda a enquadrar a necessidade antes de preparar uma proposta.</p></div><Link className="button yellow" href="/contactos">Falar com a ACJL →</Link></div>
  </div></section>
</div></SiteShell>}