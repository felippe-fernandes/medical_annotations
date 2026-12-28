# Reestruturação do Medical Notes

Estado em 27/12/2026. Feito: etapas 0, 1 e o preparo da 2. As etapas 3 (qualidade) e 4 (produto) não começaram.

## O que foi feito

| Etapa | Entrega |
| --- | --- |
| 0 | Inventário e números de partida |
| 1 | Login no Better Auth, importação dos usuários, resumo com IA consertado, datas e campos em pt-BR, nome novo |
| 2 (preparo) | Guia de cutover em [migracao-neon.md](migracao-neon.md), ensaiado com dados sintéticos |

## Decisões e trocas

- **Better Auth no próprio app, com as tabelas no Neon.** Mantém id e hash de senha de cada usuário. Custo: o app passa a cuidar do login e do envio de e-mail (Resend).
- **Cadastro continua aberto**, com confirmação de e-mail. A senha mínima continua em 6 caracteres.
- **Sessão de 30 dias**, renovada com o uso. No cutover todos entram de novo uma vez.
- **Duas janelas de cutover** (banco, depois login), para saber a causa se algo quebrar.
- **Modelo de IA trocado** para `openai/gpt-oss-120b`: o anterior foi desligado pela Groq no plano gratuito.
- **PostHog com um projeto só, o de produção.** Preview e local não enviam evento; há um interruptor para teste pontual ([observabilidade.md](observabilidade.md)). O Sentry segue com Dev e Production.
- **Nome:** Medical Notes na tela, `medical-notes` nos nomes técnicos. A URL do repositório e o endereço `vercel.app` continuam iguais.

Não foi mexido: layout das telas, ordem das anotações, conteúdo do PDF (fora nome e data de nascimento), versão do Next.js e datas já gravadas. Datas deslocadas pelo bug antigo serão corrigidas à mão.

## Antes e depois

| | `develop` antes | com os PRs abaixo |
| --- | --- | --- |
| Testes de unidade | 131 (17 arquivos) | 191 (26 arquivos) |
| Testes de fumaça | 8 | 16 |
| Cobertura de linhas | 25,1% | 33,5% |
| Arquivos / linhas versionados | 135 / 12.161 | 158 / 13.674 (sem os documentos deste PR) |
| Dependências (app / dev) | 25 / 19 | 25 / 19 (sai Supabase, entram Better Auth e bcryptjs) |
| Migrations | 2 | 3, todas aditivas |
| JS compartilhado | 106 kB | 106 kB |
| `/login` | 172 kB | 130 kB |
| `/register` | 171 kB | 128 kB |
| `/dashboard` | 163 kB | 175 kB |
| `/patients/[id]` | 315 kB | 328 kB |

Lint e tipos limpos antes e depois.

## PRs, na ordem de merge

| PR | O que é | Risco | Como reverter |
| --- | --- | --- | --- |
| #74 | Resumo com IA | baixo | reverter o merge |
| #75 | Datas e campos em pt-BR (depois do #74) | médio: mexe em todo formulário com data | reverter o merge |
| #76 | Better Auth | alto: login inteiro. Preview precisa das variáveis antes | reverter o merge; as tabelas podem ficar |
| #77 | Importação de usuários (depois do #76) | baixo: só roda à mão | reverter o merge |
| #78 | Nome Medical Notes | baixo | reverter o merge |
| #80 | PostHog só em produção | baixo | reverter o merge |
| este | Guias e relatório (por último) | nenhum no app | reverter o merge |
| #73 | `develop` → `main`, só na janela 2 | alto: vai para produção | Instant Rollback, ver o guia |

## Achados não corrigidos

Os de segurança não ficam neste repositório público; estão no relatório entregue ao Felippe. Os demais ficam para a etapa 3:

- `adjustToLocalTimezone` não é usado, e seus 4 testes falham com `TZ=America/Sao_Paulo` (já era assim).
- Há arquivos com mais de 300 linhas (os maiores: resumo com IA, formulário de anotação, medicamentos).
- Os botões de humor passam da largura em tela de 390 px.
- As rotas de tags continuam no código, sem uso.

## Provado e não provado

**Provado** em Postgres descartável, com serviços externos simulados: cadastro, confirmação, sessão, saída, recuperação de senha, limite de tentativas, isolamento entre usuários, importação (inclusive simulação e repetição), ensaio de dump, restore, conferência, importação e trava do build, datas em outros fusos, e nada médico nos eventos e erros. O CI passou nos PRs #74 a #78 e #80.

**Não provado:** nenhuma chamada real a Groq, Resend, PostHog ou Sentry; preview na Vercel; importação contra o Supabase de verdade; calendário nativo em iPhone e Android; atalho instalado em aparelho; cookies no domínio real.

## Teste manual

Só com paciente inventado, em Preview. Hoje existe um único papel (quem cadastrou o paciente).

**Rápido (5 minutos)**

1. Criar conta, confirmar pelo e-mail, entrar.
2. Criar paciente; a data de nascimento aparece igual na lista, no paciente e no PDF.
3. Criar anotação de hoje com um registro por hora; o dia e a hora são os digitados.
4. Gerar o resumo com IA e conferir se cada fato tem data.
5. Sair e entrar de novo.

**Completo (rápido, mais)**

1. "Esqueci minha senha" e entrar com a nova.
2. No celular: digitar data e hora, e usar o calendário.
3. Adicionar, alterar e excluir um medicamento; ver o histórico.
4. Excluir uma anotação, restaurar na lixeira.
5. Exportar o JSON e o PDF de um período.
6. Com uma segunda conta, abrir o endereço de um paciente da primeira: não pode aparecer nada.
7. Instalar o atalho na tela inicial e reabrir.

## O que só o Felippe faz, em ordem

| # | Tarefa | Por quê |
| --- | --- | --- |
| 1 | Trocar a senha da conta demo e a do banco no Supabase | as duas já ficaram expostas |
| 2 | Criar os projetos Neon (produção e desenvolvimento) | o preview não tem banco |
| 3 | Criar as API keys do Resend (dev e produção) | confirmação e recuperação de senha |
| 4 | Criar o projeto PostHog (só produção) e os projetos Sentry (dev e produção) | [observabilidade.md](observabilidade.md) |
| 5 | Criar as variáveis de Preview na Vercel | [migracao-neon.md](migracao-neon.md), "Preview" |
| 6 | Mergear os PRs na ordem acima, na `develop` | o preview passa a ter o código novo |
| 7 | Rodar o teste manual no preview | o que o CI não cobre |
| 8 | Marcar como Sensitive `DATABASE_URL` e `GROQ_API_KEY` | a Vercel aponta como legíveis |
| 9 | Janela 1: banco para o Neon | [migracao-neon.md](migracao-neon.md) |
| 10 | Janela 2: importar usuários, merge do #73, smoke | idem |
| 11 | Tirar o redirect do domínio antigo no painel | vale o 308 do código |
| 12 | Depois de 30 dias, decidir sobre o Supabase | é o rollback |

Falta sua aprovação, quando chegar a hora: atualizar o Next.js (etapa 3) e o custo de armazenamento dos exames (etapa 4).
