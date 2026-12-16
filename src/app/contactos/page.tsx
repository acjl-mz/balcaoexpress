import Link from "next/link";
import {Mail,Phone,MapPin,ArrowUpRight} from "lucide-react";
import {SiteShell,PageIntro} from "@/components/SiteShell";
export default function Contacts(){return <SiteShell><div className="contacts-page">
  <PageIntro eyebrow="CONTACTAR A ACJL" title="Vamos conversar sobre a sua necessidade." description="Se não encontrou o serviço certo ou precisa de orientação antes de solicitar, entre em contacto com a equipa."/>
  <section className="section"><div className="wrap">
    <div className="contacts-intro"><span className="eyebrow">CANAIS DE ATENDIMENTO</span><p>Escolha a forma mais conveniente para falar connosco. A nossa equipa orienta os próximos passos.</p></div>
    <div className="contacts-grid">
      <article className="contact-card contact-primary"><span className="contact-icon"><Phone size={22}/></span><span className="eyebrow">RESPOSTA DIRECTA</span><h2>Telefone e WhatsApp</h2><p>Fale directamente com a equipa ACJL para esclarecer a sua necessidade.</p><a href="https://wa.me/258876858131" className="contact-action">+258 876 858 131 <ArrowUpRight size={17}/></a></article>
      <article className="contact-card"><span className="contact-icon"><Mail size={22}/></span><span className="eyebrow">CONTACTO ESCRITO</span><h2>Email</h2><p>Envie uma descrição da sua necessidade ou documentação inicial.</p><a href="mailto:acjl.corporate@gmail.com" className="contact-action">acjl.corporate@gmail.com <ArrowUpRight size={17}/></a></article>
      <article className="contact-card"><span className="contact-icon"><MapPin size={22}/></span><span className="eyebrow">ÂMBITO DE ATENDIMENTO</span><h2>Moçambique</h2><p>Atendimento mediante coordenação com a equipa, de acordo com o serviço solicitado.</p><span className="contact-action">Atendimento nacional</span></article>
    </div>
    <div className="contacts-cta"><div><span className="eyebrow light">PREFERE COMEÇAR ONLINE?</span><h2>Encontre o serviço de que precisa.</h2><p>Consulte o catálogo e envie o seu pedido sem criar uma conta.</p></div><Link className="button yellow" href="/catalogo">Abrir catálogo →</Link></div>
  </div></section>
</div></SiteShell>}