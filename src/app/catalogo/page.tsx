import Link from "next/link";
import {SiteShell,PageIntro} from "@/components/SiteShell";
import {ServiceCard} from "@/components/ServiceCard";
import {categories,services} from "@/lib/catalog";

export default async function Catalog({searchParams}:{searchParams:Promise<{q?:string;categoria?:string}>}) {
  const params=await searchParams;
  const q=(params.q||"").toLowerCase();
  const category=params.categoria||"";
  const items=services.filter(s=>(!category||s.category.toLowerCase().includes(category.replace("-"," "))||category===s.category.toLowerCase())&&(!q||(s.name+" "+s.category+" "+s.intro).toLowerCase().includes(q)));
  return <SiteShell><div className="catalog-page">
    <PageIntro eyebrow="CATÁLOGO DE SERVIÇOS" title="O que precisa de tratar?" description="Explore as áreas de serviço da ACJL, compare os objectivos de cada intervenção e envie um pedido quando encontrar o que procura."/>
    <section className="section"><div className="wrap cataloglayout">
      <aside className="filters"><h3>ÁREAS DE SERVIÇO</h3><Link href="/catalogo" aria-current={!category?"page":undefined}>Todos os serviços</Link>{categories.map(c=><Link key={c.slug} href={"/catalogo?categoria="+c.slug} aria-current={category===c.slug?"page":undefined}>{c.name}</Link>)}</aside>
      <div className="catalog-results">
        <form className="searchbox" action="/catalogo" role="search"><label className="sr-only" htmlFor="catalog-search">Pesquisar serviços</label><input id="catalog-search" name="q" defaultValue={params.q||""} placeholder="Pesquisar por serviço ou necessidade…"/><button type="submit">Pesquisar</button></form>
        <div className="catalog-resultbar"><p>{items.length} {items.length===1?"serviço encontrado":"serviços encontrados"}</p>{(q||category)&&<Link href="/catalogo">Limpar filtros</Link>}</div>
        {items.length>0?<div className="servicegrid">{items.map(service=><ServiceCard key={service.slug} service={service}/>)}</div>:<div className="empty-results"><h2>Não encontrámos resultados.</h2><p>Experimente outra palavra ou remova os filtros. Se preferir, a equipa ACJL pode ajudar a identificar o serviço adequado.</p><Link className="button dark" href="/contactos">Pedir orientação</Link></div>}
      </div>
    </div></section>
  </div></SiteShell>;
}