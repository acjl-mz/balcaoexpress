"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Service } from "@/lib/catalog";

export function RequestForm({ service }: { service: Service }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<string[]>(service.questions.map(() => ""));
  const [client, setClient] = useState({ name: "", company: "", phone: "", email: "", nuit: "", location: "" });
  const [payment, setPayment] = useState({ bank: "", amount: "", paidAt: "", transactionReference: "" });
  const [proof, setProof] = useState<File | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.set("serviceSlug", service.slug);
      data.set("client", JSON.stringify(client));
      data.set("answers", JSON.stringify(answers));
      data.set("accepted", String(accepted));
      data.set("payment", JSON.stringify(payment));
      if (proof) data.set("paymentProof", proof);
      const response = await fetch("/api/requests", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível submeter o pedido.");
      router.push("/pedido-confirmado?ref=" + encodeURIComponent(result.reference));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="requestform" onSubmit={submit} aria-label="Pedido de serviço">
    <div className="formhead"><span className="eyebrow">SOLICITAÇÃO DE SERVIÇO</span><h2>Conte-nos o que precisa.</h2><p>Estes dados permitem à equipa ACJL compreender o pedido e preparar o contacto inicial.</p></div>
    <h3>01 <span>Os seus dados</span></h3>
    <p className="formhint">Indique pelo menos um contacto válido: número de telemóvel ou email. Pode fornecer ambos. Use o número de WhatsApp onde pretende receber actualizações e cópias do processo.</p>
    <div className="formgrid">{([{key:"name",label:"Nome completo",required:true,type:"text",autoComplete:"name"},{key:"company",label:"Empresa / negócio",type:"text",autoComplete:"organization"},{key:"phone",label:"Telefone / WhatsApp",type:"tel",autoComplete:"tel"},{key:"email",label:"Email",type:"email",autoComplete:"email"},{key:"nuit",label:"NUIT",type:"text",autoComplete:"off"},{key:"location",label:"Cidade / província",required:true,type:"text",autoComplete:"address-level2"}] as const).map(field=><label key={field.key}>{field.label}<input name={field.key} type={field.type} autoComplete={field.autoComplete} inputMode={field.type==="tel"?"tel":undefined} required={"required" in field && field.required === true || field.key==="phone" && !client.email.trim() || field.key==="email" && !client.phone.trim()} value={client[field.key]} onChange={e=>setClient({...client,[field.key]:e.target.value})}/></label>)}</div>
    <h3>02 <span>Sobre o serviço</span></h3>
    {service.questions.map((question,index)=><label className="question" key={question}>{question}<textarea name={`answer-${index + 1}`} required value={answers[index]} onChange={e=>setAnswers(answers.map((value,i)=>i===index?e.target.value:value))} rows={2}/></label>)}
    <h3>03 <span>Comprovativo de pagamento bancário (opcional)</span></h3>
    <p className="formhint">Se já efectuou uma transferência ou depósito bancário, pode anexar o comprovativo. A ACJL irá conferir o pagamento antes de o validar.</p>
    <div className="formgrid">
      <label>Banco<input name="bank" value={payment.bank} onChange={e=>setPayment({...payment,bank:e.target.value})} placeholder="Nome do banco"/></label>
      <label>Valor pago (MZN)<input name="amount" type="number" min="1" step="0.01" value={payment.amount} onChange={e=>setPayment({...payment,amount:e.target.value})}/></label>
      <label>Data do pagamento<input name="paidAt" type="date" value={payment.paidAt} onChange={e=>setPayment({...payment,paidAt:e.target.value})}/></label>
      <label>Referência da transferência<input name="transactionReference" value={payment.transactionReference} onChange={e=>setPayment({...payment,transactionReference:e.target.value})}/></label>
    </div>
    <label className="question">Comprovativo (PDF, JPG ou PNG; máximo 10 MB)
      <input name="paymentProof" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setProof(e.target.files?.[0] || null)}/>
    </label>
    <div className="formnotice">A submissão é um pedido de contacto, não representa aceitação da proposta nem pagamento. O comprovativo bancário ficará pendente de validação manual pela ACJL. O âmbito, prazo, honorários e eventuais despesas serão confirmados após análise.</div>
    <label className="accept"><input type="checkbox" name="accepted" required checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> Confirmo que os dados fornecidos estão correctos e aceito os termos de utilização.</label>
    {error&&<p className="formerror" role="alert" aria-live="assertive">{error}</p>}
    <button className="button primary submit" type="submit" aria-busy={busy} disabled={busy||!accepted}>{busy?"A enviar pedido…":"Enviar pedido"} <span>→</span></button>
  </form>;
}
