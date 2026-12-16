"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
export function BackofficeLogoutButton() {
 const [busy,setBusy]=useState(false); const router=useRouter();
 async function logout(){setBusy(true);await fetch("/api/backoffice/logout",{method:"POST"});router.replace("/backoffice/entrar");router.refresh();}
 return <button className="backoffice-logout" onClick={logout} disabled={busy}><LogOut size={16}/>{busy?"A sair…":"Terminar sessão"}</button>;
}
