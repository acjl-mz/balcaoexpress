import {notFound} from "next/navigation";
import {SiteShell,PageIntro} from "@/components/SiteShell";
import {RequestForm} from "@/components/RequestForm";
import {getService,services} from "@/lib/catalog";
export function generateStaticParams(){return services.map(service=>({slug:service.slug}));}
export default async function ServicePage({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const service=getService(slug);if(!service)notFound();return <SiteShell><div className="service-detail-page">
  <PageIntro eyebrow={service.category.toUpperCase()} title={service.name} description={service.intro}/>
  <section className="section"><div className="wrap detailgrid"><article className="detailbody">
    <div className="detail-kicker"><span className="eyebrow">SOBRE ESTE SERVIÇO</span><span className="detail-category">{service.category}</span></div>
    <h2>{service.description}</h2><p className="detail-outcome">{service.outcome}</p>
    <div className="detail-block"><h3>O que pode estar incluído</h3><ul>{service.bullets.map(item=><li key={item}>{item}</li>)}</ul></div>
    <div className="detail-block detail-duration"><h3>Prazo indicativo</h3><p>{service.duration}. O prazo efectivo será confirmado após análise do pedido, documentação e disponibilidade.</p></div>
    <div className="formnotice"><strong>Dimensionamento e honorários</strong><br/>Os honorários não são fixados automaticamente nesta página. A ACJL dimensionará o serviço conforme o volume, complexidade e necessidades identificadas.</div>
  </article><RequestForm service={service}/></div></section>
</div></SiteShell>}