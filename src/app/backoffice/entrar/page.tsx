import Link from "next/link";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { SiteShell, PageIntro } from "@/components/SiteShell";
import { BackofficeLoginForm } from "@/components/BackofficeLoginForm";
import { hasBackofficeAccess } from "@/lib/backoffice/auth";
import { redirect } from "next/navigation";

export const metadata = { title: "Área reservada | BalcaoExpress" };

export default async function BackofficeLoginPage() {
  if (await hasBackofficeAccess()) redirect("/backoffice");
  return <SiteShell><div className="backoffice-page">
    <PageIntro eyebrow="ACESSO RESTRITO ACJL" title="Área reservada" description="Espaço de trabalho destinado exclusivamente à equipa autorizada da ACJL."/>
    <section className="section"><div className="backoffice-login-card">
      <div className="backoffice-lock"><LockKeyhole size={25}/></div>
      <span className="eyebrow">AUTENTICAÇÃO DA EQUIPA</span>
      <h2>Entrar no back-office</h2>
      <p>Introduza a palavra-passe de acesso fornecida pela administração ACJL. Não partilhe esta credencial com clientes.</p>
      <BackofficeLoginForm/>
      <div className="backoffice-secure-note"><ShieldCheck size={17}/> Sessão privada, protegida e com expiração automática após 8 horas.</div>
      <Link className="backoffice-backlink" href="/">Voltar ao BalcaoExpress</Link>
    </div></section>
  </div></SiteShell>;
}
