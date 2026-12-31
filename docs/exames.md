# Exames (Cloudflare R2)

O arquivo do exame fica num bucket privado. O banco guarda só a chave. Sem as quatro variáveis `R2_*`, a seção de exames não aparece e o resto do app funciona igual.

## O que criar, na ordem

### Cloudflare
1. No painel, abra **R2 Object Storage** e ative o R2, se ainda não estiver ativo.
2. **Create bucket**: `medical-notes-exames-preview`.
3. **Create bucket**: `medical-notes-exames` (produção).
4. Nos dois, deixe o acesso público desligado, que é o padrão: nada de domínio público nem endereço `r2.dev`.
5. Anote o **Account ID** (na visão geral do R2, em *Account Details*).
6. Em *Account Details*, **API Tokens** → **Manage** → **Create Account API token**, permissão **Object Read & Write**, limitado só ao bucket `medical-notes-exames-preview`. Copie o *Access Key ID* e o *Secret Access Key*: aparecem uma vez só.
7. Repita o passo 6 para o bucket `medical-notes-exames`. São dois tokens: o do Preview não alcança o de produção.

### Vercel (Settings → Environment Variables)
| Variável | Preview | Production |
| --- | --- | --- |
| `R2_ACCOUNT_ID` | o Account ID | o mesmo |
| `R2_ACCESS_KEY_ID` | do token de preview | do token de produção |
| `R2_SECRET_ACCESS_KEY` | do token de preview | do token de produção |
| `R2_BUCKET` | `medical-notes-exames-preview` | `medical-notes-exames` |

Crie cada uma com o valor do seu escopo, marcada como sensível. Não cole valor nenhum em conversa, issue ou commit. Depois, faça um novo deploy.

### Neon (SQL Editor)
Só acrescenta: uma tabela e uma coluna. Rode no banco de desenvolvimento assim que o código chegar à `develop`, e no de produção **antes** de publicar na `main` (o build de produção é cancelado sem isso).

```sql
BEGIN;
-- AlterTable
ALTER TABLE "report_links" ADD COLUMN     "examIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "results" JSONB,
    "resultsById" TEXT,
    "resultsAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "exams_fileKey_key" ON "exams"("fileKey");

-- CreateIndex
CREATE INDEX "exams_patientId_day_idx" ON "exams"("patientId", "day");

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
VALUES (gen_random_uuid()::text, '3e8790d227baaf328269a497141a3f47ef9e02183f243e45aa3ff04754d72bb6', now(), '20261230200000_exams', now(), 1);
COMMIT;
```

## Leitura por IA
- **PDF com texto:** usa o mesmo modelo do resumo. O valor que a IA devolve e não está escrito no arquivo é descartado.
- **Foto:** desligada (reavaliada em 31/12/2026). Os únicos modelos da Groq que recebem imagem, `qwen/qwen3.8-27b` e `meta-models/muse-spark-open`, estão em *Preview*, e a Groq diz que modelos *Preview* não devem ser usados em produção e podem sair sem aviso longo ([modelos](https://console.groq.com/docs/models), [visão](https://console.groq.com/docs/vision)). O segundo ainda é de acesso restrito. Além disso, numa foto o app não tem como conferir se o valor proposto está escrito na imagem, como faz no PDF: a única trava seria a pessoa conferindo. Reavaliar quando houver modelo de imagem em produção.
- **PDF escaneado** (sem texto): não é lido.
- Nada é gravado sem uma pessoa confirmar.

## Custo
R2, por mês, sem pagar: 10 GB guardados, 1 milhão de escritas, 10 milhões de leituras, saída de dados grátis. Acima disso, o armazenamento padrão custa US$ 0,015 por GB por mês, com mudança anunciada para US$ 0,0185 ([preços](https://developers.cloudflare.com/r2/pricing/), lido em 30/12/2026).

## Limites
- 4 MB por arquivo (o envio passa pelo servidor). A foto é reduzida no aparelho.
- Excluir um exame apaga o arquivo e não tem volta. Apagar um paciente de vez apaga os arquivos junto.
- O "Exportar meus dados" leva os dados dos exames, não os arquivos.
