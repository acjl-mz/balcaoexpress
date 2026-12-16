"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";

export function BackofficeLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/backoffice/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível iniciar sessão.");
      router.replace("/backoffice");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao validar o acesso.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="backoffice-login-form" onSubmit={submit}>
      <label htmlFor="staff-email">Email profissional</label>
      <input id="staff-email" type="email" autoComplete="username" inputMode="email"
        value={email} onChange={event => setEmail(event.target.value)} required
        maxLength={254} autoFocus />
      <label htmlFor="staff-password">Senha</label>
      <div className="backoffice-password-field">
        <input id="staff-password" type={showPassword ? "text" : "password"}
          autoComplete="current-password" value={password}
          onChange={event => setPassword(event.target.value)} required
          minLength={8} maxLength={256} />
        <button type="button" className="backoffice-password-toggle"
          aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>
          {showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}
        </button>
      </div>
      {error && <p className="backoffice-error" role="alert">{error}</p>}
      <button className="button dark" type="submit" disabled={busy || !email.trim() || password.length < 8}>
        {busy ? <><LoaderCircle size={16} className="backoffice-spinner"/> A validar…</> : <>Entrar no back-office <ArrowRight size={16}/></>}
      </button>
    </form>
  );
}
