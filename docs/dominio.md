# Mudança de domínio

`medical-annotations.vercel.app` responde 308 para `https://medical-notes.felippefernandes.com`, mantendo caminho e query (`vercel.json`). Previews (`*-git-*.vercel.app`) e outros hosts não são afetados.

## Decisões

- **Redirect no código, não no painel:** fica versionado e revisado, responde 308 e consegue deixar o `/sw.js` de fora.
- **308, permanente:** o navegador guarda. Para desfazer, não basta remover a regra: quem já visitou pode continuar sendo redirecionado até limpar o cache.

## O que muda para quem usa

- **Precisa entrar de novo**, com o mesmo e-mail e senha. A sessão fica em cookie, e cookie não passa de um domínio para outro.
- **App instalado na tela inicial:** o atalho antigo redireciona para fora do escopo dele, então o aparelho pode abrir no navegador, com barra de endereço. Remover e instalar de novo pelo domínio novo resolve. O comportamento exato muda entre iPhone e Android e não foi testado em aparelho.

## Service worker

O plugin `next-pwa` gerava um `sw.js` que nunca chegava a ser registrado (o registro era injetado num ponto que o App Router não carrega). Ele foi removido. O `public/sw.js` atual só desinstala e limpa o cache de um service worker que exista em algum aparelho, e é o único caminho que o domínio antigo não redireciona.
