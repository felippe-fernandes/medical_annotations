# Observabilidade

PostHog mede o uso. Sentry recebe os erros. Sem as variáveis, nada é baixado nem enviado e o app funciona igual.

## Um projeto PostHog só

Este app tem **apenas o projeto de produção** no PostHog. Não existe projeto Dev (o limite é de projetos por organização, decidido em 27/12/2026).

O envio só acontece quando há prova de produção: `NEXT_PUBLIC_APP_ENV=production` **e** o endereço `medical-notes.felippefernandes.com` (`lib/observability/posthog-gate.ts`). Faltando uma das duas, o PostHog nem é baixado. Preview e local não enviam. Todo evento leva `ambiente`, para filtrar no painel.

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
| `resumo_ia_gerado` | a IA respondeu ou falhou | `sucesso`, `duracao_ms`, `com_foco` (sim ou não, nunca o texto) |
| `pdf_exportado` | PDF baixado (anotações ou resumo) | nenhuma |

`$pageview` e `$identify` também são enviados.

## Variáveis (Vercel)

| Nome | Preview | Production |
| --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | não criar | projeto do app |
| `NEXT_PUBLIC_POSTHOG_HOST` | não criar | `https://us.i.posthog.com` |
| `NEXT_PUBLIC_APP_ENV` | não criar | `production` |
| `NEXT_PUBLIC_POSTHOG_TESTE` | só no teste pontual | nunca |
| `NEXT_PUBLIC_SENTRY_DSN` | projeto Dev | projeto Production |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | opcionais, para source maps | opcionais |

As `NEXT_PUBLIC_` entram no build: mudar uma só vale depois de um novo deploy.

## O que se espera dos painéis

O código já não envia dado médico; os painéis são a segunda camada.

- **PostHog:** autocapture e session replay desligados, IP do cliente descartado.
- **Sentry:** Data Scrubber ligado e sem guardar IP. Um alerta só, para erro novo.

## Teste pontual do PostHog em Preview

1. Em Preview, crie `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` e `NEXT_PUBLIC_POSTHOG_TESTE=1`, e faça redeploy.
2. Crie um paciente inventado. No PostHog, os eventos chegam com `ambiente=preview`, sem identificar ninguém e sem texto digitado.
3. Apague as três variáveis e faça redeploy.

## Testar o Sentry

Em Preview ou local, logado, abra `/api/dev/erro-teste`. A resposta é 500 e o erro aparece no projeto Dev com `[mensagem removida]`. Em produção e sem login a rota responde 404.

## Falha da IA (Groq)

O evento e a linha de log carregam `rota`, `status`, `codigo`, `tipo`, `modelo_ia` e, nos limites, `janela` (TPM, TPD, RPM ou RPD), `limite` e `pedido`. Prompt, anotação e chave não vão.

| `status` | Causa provável | O que a tela diz |
| --- | --- | --- |
| 413 | pedido maior que o limite por minuto | escolher um período menor |
| 429 | limite de uso | esperar (antes disso, uma nova tentativa se a espera for de até 10 s) |
| 401, 403, 404, ou `codigo=model_decommissioned` | chave ou modelo | avisar quem cuida do app |
| sem `status` | sem resposta da Groq (prazo ou rede) | tentar em alguns minutos |

Para provar no Preview: crie `GROQ_MODEL=modelo-sintetico` só em Preview, faça redeploy, gere um resumo de um paciente inventado, confira o evento no Sentry Dev (`status=404`, `codigo=model_not_found`) e apague a variável.

## Como isto foi provado

`smoke/observability.spec.ts` troca PostHog, Sentry e Groq por um servidor local que grava tudo o que o app tentou enviar, faz o fluxo completo no modo de teste e confere que nenhum texto digitado, e-mail ou id de registro aparece. O modo de produção é coberto pelos testes de unidade do portão.
