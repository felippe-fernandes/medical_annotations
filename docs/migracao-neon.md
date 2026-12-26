# Migração do banco: Supabase → Neon

Só o banco muda. **O login continua no Supabase Auth**, com o mesmo e-mail, senha e id de usuário, então os dados continuam ligados à mesma pessoa.

Os comandos são para PowerShell, no seu computador.

## Regras

- **Nunca** rode `prisma db push`, `prisma migrate reset`, `prisma migrate dev`, seed, `DROP`, `TRUNCATE` ou `DELETE` em massa em banco com dado real.
- **Não altere nem apague nada no Supabase.** Ele é o rollback por pelo menos 30 dias.
- Preview e desenvolvimento nunca usam o banco de produção nem cópia dele.
- Os arquivos de dump contêm dado médico. Guarde fora do repositório, em disco criptografado (BitLocker), e não envie por e-mail ou chat.
- Não cole connection string em chat, issue ou commit.

## Duas janelas, uma mudança por vez

1. **Janela 1, só o banco.** O app que está no ar passa a usar o Neon. O código não muda: ele funciona no banco novo porque as mudanças de schema são só aditivas.
2. **Janela 2, o código.** Depois de alguns dias estável, `develop` entra na `main` (lixeira, exportação, observabilidade, domínio).

Assim, se algo der errado, você sabe o que causou.

Se fizer o merge antes da janela 1, o build de produção falha de propósito (`scripts/check-schema.mjs`) e o app antigo continua no ar.

## Preparação (sem pressa, o app segue no ar)

### Ferramentas

- **PostgreSQL Command Line Tools** (https://www.postgresql.org/download/windows/). O `pg_dump` precisa ser de versão igual ou maior que a do servidor. Coloque a pasta no PATH da janela atual, trocando `17` pela sua versão:

```powershell
$env:Path += ";C:\Program Files\PostgreSQL\17\bin"
```

- Node 20 ou mais novo, e o repositório na branch `develop`:

```powershell
git clone https://github.com/felippe-fernandes/medical_annotations.git
cd medical_annotations
git checkout develop
npm ci
```

### Variáveis de conexão

`Read-Host` evita que a senha fique no histórico do PowerShell. Valem só para a janela atual.

```powershell
$env:SUPA = Read-Host "Supabase, porta 5432"
```

Use a conexão direta ou o **Session pooler** (botão Connect no painel), sempre porta **5432**, não 6543. A conexão direta usa IPv6 e pode não funcionar na sua rede.

### Neon

1. Projeto de **produção** (região igual à das funções da Vercel; veja em Settings, Functions). Copie a string **pooled** e a **direct** (sem `-pooler`).
2. Um **projeto separado** para desenvolvimento e preview. Não use um branch criado a partir da produção: **branch do Neon copia os dados do pai**.

```powershell
$env:NEON = Read-Host "Neon producao, string direct"
```

### 1. Conferir o schema do Supabase (só leitura)

```powershell
npx prisma migrate diff --from-url "$env:SUPA" --to-schema-datamodel prisma/schema.prisma --script
```

Esperado: só **criar** as 4 colunas `deletedAt` e a tabela `audit_logs`. Se aparecer `DROP`, alteração de tipo ou tabela que você não conhece, **pare** e analise antes. Este comando só imprime, não aplica nada.

### 2. Ensaio completo (recomendado, dias antes)

Faça os passos 3 a 5 uma vez com o app no ar. O resultado pode diferir em linhas criadas depois do dump, o que é normal no ensaio. Depois apague o banco de produção **no Neon** e crie outro vazio para o cutover.

## Janela 1: cutover do banco

Combine o horário e confirme que **ninguém está usando o app**. Confirme antes que a Vercel está aceitando deploy (sem "Deployment rate limited").

### 3. Backup do Supabase

Dump completo, para guardar:

```powershell
pg_dump "$env:SUPA" --schema=public --no-owner --no-privileges -Fc -f ..\backup-completo.dump
```

Dump só dos dados das tabelas do app, para restaurar:

```powershell
pg_dump "$env:SUPA" --data-only --no-owner --no-privileges -t public.patients -t public.daily_notes -t public.hourly_notes -t public.medications -t public.medication_changes -Fc -f ..\dados.dump
```

Confira que os arquivos existem e listam as 5 tabelas em `TABLE DATA`:

```powershell
pg_restore --list ..\dados.dump
```

### 4. Restaurar no Neon

Crie as tabelas pelas migrations (o banco precisa estar vazio):

```powershell
$env:DATABASE_URL = $env:NEON; $env:DIRECT_URL = $env:NEON; npx prisma migrate deploy
```

Restaure os dados. É uma transação só: ou entra tudo, ou nada.

```powershell
pg_restore --dbname="$env:NEON" --data-only --no-owner --single-transaction --exit-on-error ..\dados.dump
```

Se falhar, leia o erro. Para tentar de novo, use um banco **novo e vazio no Neon**.

### 5. Conferir origem x destino

```powershell
$env:SOURCE_DATABASE_URL = $env:SUPA; $env:TARGET_DATABASE_URL = $env:NEON; npm run db:check
```

Só siga com `IDÊNTICO` (contagens, ids e conteúdo, sem imprimir dado). `audit_logs` aparece só no destino e vazia, o que é esperado.

Se acusar uma tabela que existe só na origem (sobra antiga, como uma tabela de tags), confira o que é. Ela está no `backup-completo.dump`. Para seguir sem ela: `npm run db:check -- --ignore nome_da_tabela`.

### 6. Trocar as variáveis na Vercel

Hoje `DATABASE_URL` e `DIRECT_URL` são **uma variável só para Production, Preview e Development**.

1. Anote os valores atuais num gerenciador de senhas. São o rollback.
2. Edite `DATABASE_URL` e `DIRECT_URL` para valerem **só em Production**, com as strings do Neon: pooled em `DATABASE_URL`, direct em `DIRECT_URL`. Marque como Sensitive.
3. Crie outras `DATABASE_URL` e `DIRECT_URL` para **Preview e Development** apontando para o projeto de desenvolvimento.
4. Crie `PREVIEW_DATABASE_HOST` (só Preview) com o host do banco de desenvolvimento.

Trocar a variável não muda o que já está no ar.

### 7. Redeploy e teste

1. Vercel, Deployments, deploy atual de Production, **Redeploy**.
2. Login real. **Primeiro só leitura:** a lista de pacientes, um paciente, anotações antigas com os registros por horário, medicamentos e histórico.
3. Rode o `db:check` de novo. A origem não pode ter mudado desde o passo 3.
4. Só então libere o uso. A primeira escrita no Neon é o ponto em que voltar passa a exigir o passo de rollback com dados.

Apague `..\dados.dump`. Guarde `..\backup-completo.dump`.

## Janela 2: código novo

Antes: [observabilidade.md](observabilidade.md) (variáveis do PostHog e do Sentry) e os passos 1 a 5 de [dominio.md](dominio.md).

1. Aplicar migrations novas no Neon de produção, se houver alguma além das que você rodou no passo 4:

```powershell
npx prisma migrate status
```

2. Abrir o PR `develop` → `main` e fazer o merge. A Vercel builda e publica.
3. Smoke: login no domínio novo, abrir um paciente, exportar o JSON, abrir a lixeira.

## Preview com dados sintéticos

Com o projeto Neon de desenvolvimento vazio:

```powershell
$env:DEV = Read-Host "Neon dev, string direct"; $env:DATABASE_URL = $env:DEV; $env:DIRECT_URL = $env:DEV; npx prisma migrate deploy
```

Abra um preview, cadastre um paciente inventado e teste. Os previews usam o mesmo Supabase Auth, então use uma conta de teste sua, não a do usuário real.

Para conferir a trava: antes de criar `PREVIEW_DATABASE_HOST`, um preview deve falhar ao carregar dados.

## Rollback

**Na janela 1** (código antigo):

1. Volte `DATABASE_URL` e `DIRECT_URL` de Production para os valores do Supabase.
2. Redeploy.

**Depois de haver escritas no Neon**, o Supabase não tem esses dados. Antes de voltar, faça `pg_dump` do Neon e planeje copiar o que é novo. Nada deve ser descartado.

**Na janela 2** (código novo com problema):

- Use **Instant Rollback** para o deploy criado no passo 7 (código antigo, **já com Neon**). Um deploy anterior a ele ainda usa as variáveis do Supabase e esconderia o que foi escrito desde o cutover.
- O código antigo ignora a lixeira: **itens excluídos voltam a aparecer** até o código novo voltar.
- O redirect 308 pode ficar no cache do navegador. Ver [dominio.md](dominio.md).

**O código novo não roda no Supabase** sem as migrations. Não aplique nada lá.

## Depois do cutover

- **Supabase:** continua sendo o login. Projetos no plano gratuito podem ser pausados por inatividade, e não tenho certeza se chamadas só de Auth contam como atividade. Confira no painel nas primeiras semanas, porque um projeto pausado impede o login.
- **Não apague o banco do Supabase** por pelo menos 30 dias. A decisão de quando encerrar é sua, e o Auth precisa continuar.

## Rotina de backup

Duas camadas:

1. **Histórico do Neon (point-in-time restore).** A janela depende do plano: confira no painel qual é a sua. Ela cobre erro recente, não perda de conta.
2. **`pg_dump` agendado, fora do Neon.** Não use GitHub Actions: o repositório é público e o dump é dado médico.

Salve a senha em `%APPDATA%\postgresql\pgpass.conf` (uma linha `host:5432:banco:usuario:senha`) e crie `C:\backups\backup-medical.ps1`, com a string **sem senha**:

```powershell
$destino = "C:\backups\medical-$(Get-Date -Format yyyy-MM-dd).dump"
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" "postgresql://USUARIO@HOST_DIRECT/BANCO?sslmode=require" --no-owner --no-privileges -Fc -f $destino
if ($LASTEXITCODE -ne 0) { Write-Error "Backup falhou"; exit 1 }
```

Agende toda semana (ou todo dia, se o app for usado todo dia):

```powershell
schtasks /Create /TN "Backup Medical" /SC DAILY /ST 20:00 /TR "powershell -ExecutionPolicy Bypass -File C:\backups\backup-medical.ps1"
```

### Teste de restore (todo mês)

Um backup que nunca foi restaurado não está provado. Restaure o último dump num projeto Neon temporário e vazio, confira e apague o projeto.

```powershell
$env:TESTE = Read-Host "Neon temporario, string direct"; pg_restore --dbname="$env:TESTE" --no-owner --no-privileges --single-transaction --exit-on-error C:\backups\medical-AAAA-MM-DD.dump
```

```powershell
$env:SOURCE_DATABASE_URL = $env:NEON; $env:TARGET_DATABASE_URL = $env:TESTE; npm run db:check
```

Diferenças só em linhas criadas depois do dump são esperadas.

O app também tem exportação em JSON pelo dashboard. É uma cópia legível para o usuário, não substitui o dump.
