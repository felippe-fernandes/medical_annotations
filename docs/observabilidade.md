# Observabilidade

PostHog mede o uso. Sentry recebe os erros. Sem as variáveis, nada é baixado nem enviado e o app funciona igual.

## Regra de ouro

Dado médico nunca sai do app: nada de nome, data de nascimento, descrição, medicação, dosagem, humor, tag, texto de IA ou e-mail.

- **Eventos:** lista fechada em `lib/observability/events.ts`. Identificação só pelo id opaco do usuário.
- **Pageview:** só o nome da tela, sem query string, com qualquer id trocado por `:id`.
- **Erro:** tipo, pilha e rota. A mensagem vira `[mensagem removida]` (só o código do banco fica).
- **Desligado:** autocapture, session replay, heatmaps, surveys, breadcrumbs, sessões e tracing.
- **Flags:** o app não usa nenhuma. Se um dia usar, flag nunca controla acesso a dado nem função essencial.

## Eventos

| Evento | Quando | Propriedades |
| --- | --- | --- |
| `login_concluido` | login com sucesso | nenhuma |
| `paciente_criado` | paciente salvo | nenhuma |
| `nota_diaria_criada` | anotação salva | nenhuma |
| `nota_horaria_criada` | registro por hora salvo | nenhuma |
| `medicamento_criado` | medicamento salvo | nenhuma |
| `medicamento_alterado` | um evento por campo alterado | `campo`: nome do campo, nunca o valor |
| `resumo_ia_gerado` | a IA respondeu ou falhou | `sucesso`, `duracao_ms` |
| `pdf_exportado` | PDF baixado (anotações ou resumo) | nenhuma |

`$pageview` e `$identify` também são enviados.

## Variáveis (Vercel)

| Nome | Preview | Production |
| --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | projeto Dev | projeto Production |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` | `https://us.i.posthog.com` |
| `NEXT_PUBLIC_SENTRY_DSN` | projeto Dev | projeto Production |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | opcionais, para source maps | opcionais |

Mudou uma `NEXT_PUBLIC_`, faça um novo deploy.

## Configurar nos painéis

Faça nos dois projetos (Dev e Production) antes de colocar a chave na Vercel.

1. **PostHog** (região US): em *Settings* do projeto, desligar *Autocapture* e *Session replay* e ligar *Discard client IP data*.
2. **Sentry:** projeto Next.js; em *Security & Privacy*, ligar *Data Scrubber* e *Prevent Storing of IP Addresses*; em *Alerts*, criar "A new issue is created" enviando e-mail para você. Não crie outros alertas.

## Testar o Sentry

Em Preview ou local, logado, abra `/api/dev/erro-teste`. A resposta é 500 e o erro aparece no projeto Dev com `[mensagem removida]`. Em produção e sem login a rota responde 404.

## Provar o envio real no Preview

1. Com as chaves dos projetos Dev na Vercel (Preview), faça um redeploy do preview.
2. Entre, crie um paciente inventado e uma anotação.
3. PostHog Dev, *Activity*: aparecem `login_concluido`, `paciente_criado` e `nota_diaria_criada`, sem nenhum texto digitado.
4. Abra `/api/dev/erro-teste`. Sentry Dev: um erro novo com `[mensagem removida]`, e o e-mail de alerta chega.

## Como isto foi provado

`smoke/observability.spec.ts` troca PostHog, Sentry e Groq por um servidor local que grava tudo o que o app tentou enviar, faz o fluxo completo e confere que nenhum texto digitado, e-mail ou id de registro aparece. Entrega nos serviços de verdade só pode ser conferida depois que os projetos existirem.
