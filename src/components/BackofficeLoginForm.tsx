"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ArrowRight } from "lucide-react";

export function BackofficeLoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/backoffice/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível iniciar sessão.");
      router.replace("/backoffice"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao validar o acesso."); }
    finally { setBusy(false); }
  }
  return <form className="backoffice-login-form" onSubmit={submit}>
    <label htmlFor="staff-password">Palavra-passe de acesso</label>
    <input id="staff-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={14} maxLength={256} autoFocus/>
    {error && <p className="backoffice-error" role="alert">{error}</p>}
    <button className="button dark" type="submit" disabled={busy || password.length < 14}>{busy ? "A validar…" : "Entrar no back-office"} <ArrowRight size={16}/></button>
  </form>;
}
