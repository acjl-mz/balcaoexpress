import Link from "next/link";
import {SiteShell,PageIntro} from "@/components/SiteShell";
export default function Track(){return <SiteShell><div className="tracking-page">
  <PageIntro eyebrow="ACOMPANHAMENTO" title="Tem uma referência de pedido?" description="A referência permite à equipa localizar o seu pedido. Nesta fase, o acompanhamento é feito directamente com a ACJL."/>
  <section className="section"><div className="wrap tracking-layout">
    <div className="tracking-copy"><span className="eyebrow">ACOMPANHAMENTO DO PEDIDO</span><h2>Vamos localizar o seu processo.</h2><p>Tenha consigo a referência recebida na confirmação do pedido. Ao contactar a equipa, partilhe esse código para facilitar a consulta.</p><div className="tracking-steps"><span>01 <b>Localize a referência</b></span><span>02 <b>Contacte a equipa ACJL</b></span><span>03 <b>Receba a actualização</b></span></div></div>
    <aside className="tracking-card"><span className="tracking-icon">↗</span><span className="eyebrow">CANAL DE ATENDIMENTO</span><h2>Fale connosco pelo WhatsApp</h2><p>Envie a referência do pedido e solicite uma actualização do estado.</p><a className="button dark" href="https://wa.me/258876858131?text=Gostaria%20de%20acompanhar%20o%20meu%20pedido%20BalcaoExpress.">Acompanhar via WhatsApp →</a><p className="tracking-email">Também pode escrever para <a href="mailto:acjl.corporate@gmail.com">acjl.corporate@gmail.com</a>.</p></aside>
  </div></section>
</div></SiteShell>}