# Exames (Cloudflare R2)

O arquivo do exame fica num bucket privado. O banco guarda só a chave. Sem as quatro variáveis `R2_*`, a seção de exames não aparece e o resto do app funciona igual.

## Decisões de armazenamento

- **Bucket sem acesso público:** nada de domínio público nem endereço `r2.dev`. O arquivo abre por um endereço assinado que vence em minutos.
- **Um bucket e um token por ambiente:** o token é limitado ao próprio bucket, com leitura e escrita de objetos. O de um ambiente não alcança o do outro.
- **Tabela `exams`:** definida em `prisma/schema.prisma`; a migration é `20261230200000_exams`.

## Variáveis

| Variável | O que é |
| --- | --- |
| `R2_ACCOUNT_ID` | conta da Cloudflare |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | token do bucket daquele ambiente |
| `R2_BUCKET` | nome do bucket daquele ambiente |

Não cole valor nenhum em conversa, issue ou commit.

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
