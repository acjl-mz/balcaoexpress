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


## Phase 1 — request foundation

The request intake persists customer details, service snapshots, answers and an initial history event in Supabase. Public submissions are written through a server-only RPC; the service-role key must never be exposed to browser code.

### Required server environment
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side secret only)

SMTP is optional and used only for notifications. A notification failure does not roll back a successfully persisted request.

Apply `supabase/migrations/20261216000100_create_request_core.sql` to the dedicated BalcaoExpress Supabase project before enabling submissions. Do not point this app at the FacturaExpress or another product database.

The customer form accepts a valid phone number or email; providing both is supported. Dual-channel verification (email + SMS) and the protected admin workspace in this same app are subsequent implementation blocks, not active in this foundation release.


## Supabase — ambiente BalcaoExpress

Projecto dedicado criado e activo:
- Project ref: `zgshdewnfmculdbbjlvx`
- Região: `eu-central-1` (Frankfurt)
- API URL: `https://zgshdewnfmculdbbjlvx.supabase.co`

As migrações `20261216000100_create_request_core.sql` e `20261216000200_bank_proofs_and_process_documents.sql` foram aplicadas. As seis tabelas de negócio estão com RLS activa. O bucket `request-private-files` é privado, limitado a PDF/JPG/PNG e 10 MB.

A função de criação de pedidos usa permissões de servidor (`service_role`); não conceder execução ao utilizador anónimo. O URL já foi configurado no Vercel. Falta adicionar `SUPABASE_SERVICE_ROLE_KEY` como variável **Sensitive/Encrypted** em Preview, Development e Production, e voltar a publicar. Obter esta chave em Supabase → Project Settings → API Keys; nunca a colocar no código, num ficheiro versionado ou em `NEXT_PUBLIC_*`.

O carregamento do comprovativo só fica operacional quando a chave de serviço estiver configurada no Vercel.
