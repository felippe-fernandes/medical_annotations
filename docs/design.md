# Design do Medical Notes

Quem usa: familiar ou cuidador sem formação clínica, quase sempre no celular, muitas vezes mais velho.

## Decisões

| Tema | Escolha | Descartado | Por quê |
| --- | --- | --- | --- |
| Claro ou escuro | Só claro | Só escuro (o de antes); os dois | Texto escuro em fundo claro lê melhor em ambiente claro e para vista cansada. Manter dois temas dobra a conferência de contraste e de telas. |
| Fonte | Atkinson Hyperlegible Next, servida pelo próprio app | Arial (a de antes); fonte do sistema; Inter | Desenhada para baixa visão: separa 0/O e 1/l/I, o que importa em dose e horário. A do sistema muda de aparelho para aparelho. |
| Cor de ação | Azul `#1c4db8` | Roxo; verde-água | Azul só marca ação e item escolhido. Verde-água confundiria com "feito". Roxo não tinha significado. |
| Status | Verde: feito. Âmbar: falta. Vermelho: excluir e erro | Cor por funcionalidade (verde no PDF, roxo na IA) | Cor precisa dizer uma coisa só. |
| Ícones | lucide | Emoji | Emoji muda de desenho em cada aparelho. |
| Componentes | Padrão shadcn sobre Radix, um arquivo por componente em `components/ui` | Cartões montados à mão em cada tela | Um sistema só de botão, campo, diálogo e estado. |
| Diálogos | Sobem de baixo no celular, centrados em tela grande | Sempre centrados | Os botões ficam ao alcance do polegar. |
| Barra de baixo | Início, Pacientes, Anotar, Remédios, Mais | "Medicamentos" por extenso | Cinco itens em 360px: "Medicamentos" não cabe legível. O título da tela e o menu lateral usam "Medicamentos". |

## Regras

- O uso é cerca de 98% no celular: desenhe e confira a 360px primeiro; o computador vem depois.
- Cores, raio e fonte vivem só em `app/globals.css`. Os pares de texto e fundo são testados em
  `lib/__tests__/contrast.test.ts` (WCAG AA).
- Corpo de 16px, texto secundário de 14px no mínimo, alvos de toque de 44px no mínimo.
- O zoom não é travado. Alturas são mínimas, nunca fixas, para a fonte ampliada não cortar texto.
- Botão tem rótulo escrito, não só ícone.
- Sem gradiente, vidro, 3D ou textura. Animação só em mudança de estado e desligada com "reduzir movimento".

- O zero da Atkinson é cortado e a fonte não tem alternativa. Só o caractere "0" vem de
  `app/fonts/zero-*.woff2` (o mesmo desenho sem o traço), gerados por `scripts/make-zero-font.py`.
- Avisos (toasts) aparecem embaixo, acima da barra de navegação, de "Salvar" ou dos botões do painel
  (`--toast-bottom`). Barra nova fixa no pé da tela precisa entrar nessa regra.
- "N dias" sempre conta N datas, com hoje (`lastDays` em `lib/period.ts`), na Home, no PDF e na IA.

## Tour e ajuda

- O tour abre sozinho na primeira visita ao Início. "Pular" e "Concluir" guardam isso em `tour_progress` (uma linha por usuário, sem dado clínico).
- Os alvos são itens da navegação, marcados com `data-tour`: assim o tour não troca de página.
- Sem a tabela (migration não aplicada), ele não abre sozinho; "Ver o tour de novo" continua funcionando.
- A ajuda fica em `/ajuda`. Mudou uma tela ou um nome de botão, atualize o texto dela e o do tour.
