# Mudança de domínio

`medical-annotations.vercel.app` passa a responder 308 para `https://medical-notes.felippefernandes.com`, mantendo caminho e query (`vercel.json`). Previews (`*-git-*.vercel.app`) e outros hosts não são afetados.

## Ordem (importa)

O redirect vale assim que este código chega na `main`. **Se o domínio novo ainda não responder nesse momento, o app fica inacessível.**

1. Vercel, projeto `medical-annotations`, Settings, Domains: adicionar `medical-notes.felippefernandes.com`.
2. Criar no DNS de `felippefernandes.com` o registro que a Vercel mostrar. Esperar "Valid Configuration".
3. Abrir `https://medical-notes.felippefernandes.com` e fazer login. O app de hoje já responde ali.
4. Supabase, Authentication, URL Configuration: trocar o Site URL para o domínio novo e adicionar `https://medical-notes.felippefernandes.com/**` nas Redirect URLs. Sem isso, e-mails de confirmação continuam apontando para o endereço antigo.
5. Vercel, variável `NEXT_PUBLIC_APP_URL=https://medical-notes.felippefernandes.com` só em Production.
6. Só então fazer o merge de `develop` em `main`, depois que o banco já estiver no Neon (a "Janela 2" de [migracao-neon.md](migracao-neon.md)).

## O que o usuário vai notar

- **Vai precisar entrar de novo**, com o mesmo e-mail e senha. A sessão fica em cookie, e cookie não passa de um domínio para outro.
- **App instalado na tela inicial:** o atalho antigo abre o endereço antigo, que redireciona para fora do escopo dele, então o aparelho pode abrir no navegador, com barra de endereço. Remova o atalho e instale de novo pelo domínio novo. O comportamento exato muda entre iPhone e Android e não foi testado em aparelho.
- **Aba antiga aberta durante a troca:** pode mostrar erro ao salvar. Recarregar resolve. Por isso a troca é feita com ninguém usando o sistema.
- O navegador guarda o redirect 308. Para desfazer, não basta remover a regra: quem já visitou pode continuar sendo redirecionado até limpar o cache.

## Service worker

O plugin `next-pwa` gerava um `sw.js` que nunca chegava a ser registrado (o registro era injetado num ponto que o App Router não carrega). Ele foi removido. O `public/sw.js` atual só desinstala e limpa o cache de um service worker que exista em algum aparelho, e é o único caminho que o domínio antigo não redireciona.

## Conferir depois do deploy

```bash
curl -sI "https://medical-annotations.vercel.app/login?a=1"
```

Esperado: `308` e `location: https://medical-notes.felippefernandes.com/login?a=1`.

```bash
curl -sI https://medical-annotations.vercel.app/sw.js
```

Esperado: `200`.
