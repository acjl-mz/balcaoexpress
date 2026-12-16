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
      <p>Introduza o email profissional e a senha da sua conta individual, criada pelo super administrador ACJL.</p>
      <BackofficeLoginForm/>
      <div className="backoffice-secure-note"><ShieldCheck size={17}/> Sessão individual protegida pelo Supabase Auth.</div>
      <Link className="backoffice-backlink" href="/">Voltar ao BalcaoExpress</Link>
    </div></section>
  </div></SiteShell>;
}
