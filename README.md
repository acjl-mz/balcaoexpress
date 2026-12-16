# BalcaoExpress

Balcão digital de serviços empresariais da ACJL — Contabilidade & Serviços, em Moçambique.

## Stack
Next.js 15, React 19, TypeScript e envio de pedidos por email SMTP.

## Desenvolvimento
1. `npm install`
2. Copiar `.env.example` para `.env.local` e configurar SMTP.
3. `npm run dev`

## Verificação
`npm run lint` e `npm run build`.

Os pedidos só são confirmados depois de a API aceitar o envio de email. O valor final e o âmbito são sempre confirmados pela equipa ACJL.
