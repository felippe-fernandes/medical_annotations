import { ReplayTourButton } from "@/components/tour/ReplayTourButton";
import { Page, PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";
import { ChevronDown } from "lucide-react";

const TOPICS = [
  {
    title: "Como anotar o dia",
    steps: [
      "Toque em “Anotar” no meio da barra de baixo (no computador, no menu ao lado).",
      "Marque que horas acordou e dormiu, escolha o humor e as marcações do dia.",
      "Para algo que aconteceu numa hora certa, preencha “registro por horário” e toque em “Adicionar Registro”.",
      "Toque em “Salvar anotação”. Se você sair antes de salvar, o texto fica guardado neste aparelho por 7 dias. Sair da conta apaga o rascunho.",
    ],
  },
  {
    title: "Corrigir ou excluir uma anotação",
    steps: [
      "Abra a pessoa em “Pacientes” e toque no dia, na lista ou no calendário.",
      "Use “Editar anotação” para corrigir. “Excluir anotação” fica no fim da tela e manda para a lixeira.",
    ],
  },
  {
    title: "Remédios",
    steps: [
      "Em “Remédios” você adiciona, edita e desativa o que a pessoa toma.",
      "Desativar guarda o remédio na lista de desativados. “Histórico” mostra cada mudança de dose.",
    ],
  },
  {
    title: "Lembrete de remédio",
    steps: [
      "Ao adicionar ou editar um medicamento, toque em “Adicionar horário”. Sem horário, não há lembrete.",
      "No dia, cada horário aparece no Início e na ficha. Quem deu toca em “Marcar como dado”, e os outros veem o nome e a hora.",
      "O que ficou pendente ontem continua na tela até o meio-dia, marcado como “Ontem”.",
      "Marcou sem querer? “Desfazer” volta a dose para pendente. O app não envia notificação no celular.",
    ],
  },
  {
    title: "Aviso de remédio acabando",
    steps: [
      "No medicamento, toque em “Quantidade” e diga quantos há agora, quanto vai em cada dose e com quantos dias de antecedência avisar.",
      "O app desconta pelos horários do lembrete. É uma conta, não o que foi de fato tomado: confira a caixa de vez em quando.",
      "Comprou mais? Informe o novo total. O que foi informado antes fica guardado.",
      "Sem quantidade informada, ou sem horários no lembrete, não há aviso.",
    ],
  },
  {
    title: "Registros do dia: pressão, banho, alimentação e outros",
    steps: [
      "No Início ou na ficha, toque no registro, por exemplo “Banho”, e confirme. A hora e o seu nome ficam guardados.",
      "Na ficha, quem é Administrador toca em “Escolher” para decidir quais aparecem: glicemia, temperatura, peso, dor e fralda vêm desligados.",
      "Registrou errado? Toque na lixeira ao lado. Cada pessoa apaga o que registrou; o Administrador apaga qualquer um.",
      "Os registros entram no PDF e no resumo com IA.",
    ],
  },
  {
    title: "Alergias, médico e contato de emergência",
    steps: [
      "Na ficha da pessoa, em “Saúde e contatos”, toque em “Adicionar” ou “Editar”. Tudo é opcional.",
      "A alergia aparece em destaque no topo da ficha. Todos os campos saem no PDF.",
      "Só quem é Administrador muda essas informações; os outros só veem.",
    ],
  },
  {
    title: "Consultas",
    steps: [
      "Abra a pessoa em “Pacientes” e toque em “Marcar consulta”. Só a data e a hora são obrigatórias.",
      "A próxima aparece no Início e na ficha. No dia, toque em “Marcar como realizada”.",
      "Consulta não se apaga: “Cancelar consulta” guarda em “Anteriores e canceladas”, e o “Histórico” mostra cada mudança.",
    ],
  },
  {
    title: "Levar para o médico (PDF e resumo com IA)",
    steps: [
      "Abra a pessoa em “Pacientes” e procure “Relatórios para o médico”.",
      "Escolha o período. “Desde a última consulta” aparece quando algum dia foi marcado com “Consulta médica”.",
      "O resumo com IA pode errar: leia e corrija antes de mostrar ao médico.",
    ],
  },
  {
    title: "Link para o médico",
    steps: [
      "Na ficha, em “Relatórios para o médico”, toque em “Link para o médico”, escolha o período e por quanto tempo o link vale.",
      "O médico abre sem conta e vê só aquele paciente e período, com o botão de baixar o PDF. O resumo com IA não vai.",
      "Envie na hora: o app não mostra o mesmo endereço de novo. Quem tiver o endereço consegue ver.",
      "A ficha mostra quando o link foi aberto, e “Revogar” o desliga na hora.",
      "Quem anota gera e revoga os próprios links; o administrador revoga qualquer um.",
    ],
  },
  {
    title: "Exames",
    steps: [
      "Na ficha, em “Exames”, toque em “Enviar exame”, escolha a foto ou o PDF (até 4 MB), diga que exame é e a data.",
      "“Abrir” e “Baixar” mostram o arquivo. Em “Valores”, digite os resultados ou peça “Ler com IA” e confira linha por linha: nada é salvo sem você confirmar.",
      "Um exame só entra no PDF ou no link para o médico se você marcar.",
      "Só o Administrador exclui. O arquivo é apagado de verdade, sem lixeira.",
    ],
  },
  {
    title: "Mandar a lista de remédios",
    steps: [
      "Na ficha ou em “Remédios”, toque em “Exportar remédios”.",
      "Escolha “Enviar pelo WhatsApp”, “Copiar texto” ou “Baixar PDF”. A prévia mostra o que vai.",
    ],
  },
  {
    title: "Dividir o cuidado com outra pessoa",
    steps: [
      "Abra a pessoa em “Pacientes” e toque em “Quem tem acesso”. O botão aparece para quem é Administrador.",
      "Digite o e-mail, escolha “Leitor” (só vê), “Anotador” (também anota) ou “Administrador” (pode tudo) e toque em “Convidar”.",
      "A pessoa entra, ou cria a conta, com esse mesmo e-mail e confirma o endereço. Para tirar o acesso, toque em “Remover acesso”.",
      "Um paciente dividido tem o selo “Compartilhado”. A ficha mostra o seu nível, e o que outra pessoa escreveu leva o nome dela.",
    ],
  },
  {
    title: "Excluí sem querer",
    steps: [
      "Abra “Mais” e depois “Lixeira”, e toque em “Restaurar”.",
      "Nada é apagado sozinho. Apagar para sempre pede que você digite EXCLUIR.",
    ],
  },
  {
    title: "Tema escuro, letra maior e cópia dos dados",
    steps: [
      "Em “Mais”, “Aparência” escolhe entre claro, escuro ou o que o aparelho estiver usando.",
      "O app acompanha o tamanho de letra do celular, e dá para ampliar a tela com dois dedos.",
      "Em “Mais”, “Exportar meus dados” baixa uma cópia de tudo num arquivo.",
    ],
  },
];

export default async function HelpPage() {
  await requireUser();

  return (
    <Page>
      <PageHeader title="Ajuda" back={{ href: "/mais", label: "Mais" }} />

      <div className="space-y-2">
        {TOPICS.map(({ title, steps }) => (
          <details key={title} className="group rounded-xl border border-border bg-card">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-lg font-bold">
              <span className="flex-1">{title}</span>
              <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground group-open:rotate-180" />
            </summary>
            <ol className="list-decimal space-y-2 px-4 pb-4 pl-9">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        ))}
      </div>

      <ReplayTourButton />
    </Page>
  );
}
