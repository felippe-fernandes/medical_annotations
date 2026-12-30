/**
 * Passos do tour. `since` é a versão do tour em que o passo entrou ou mudou: quem já viu uma
 * versão recebe só o que veio depois. Novidade nova: reescreva o passo do lugar onde ela mora (ou
 * crie um) e dê a ele since = TOUR_VERSION + 1. Total e contagem saem desta lista.
 *
 * Os alvos ficam na navegação, que está em toda tela: o tour não precisa trocar de página.
 */
export interface TourStep {
  target: string | null;
  title: string;
  text: string;
  since: number;
  /** Fala de algo que só quem anota faz. */
  writes?: true;
}

export const PLACES: TourStep[] = [
  { since: 1, writes: true, target: "anotar", title: "Anotar o dia", text: "Um toque abre a anotação de hoje. Marque sono, humor e o que aconteceu, e salve." },
  { since: 6, target: "/dashboard", title: "Início", text: "Quem falta anotar hoje, a próxima consulta e a semana, tudo num lugar." },
  { since: 7, target: "/dashboard", title: "Registros do dia", text: "Pressão, banho, alimentação e intercorrência em poucos toques, no Início e na ficha, com a hora e o nome de quem registrou. O Administrador escolhe quais aparecem." },
  { since: 6, target: "/patients", title: "Pacientes", text: "A ficha de cada pessoa, com alergias, condições e contato de emergência. No cuidado dividido, ela mostra o seu nível: Administrador, Anotador ou Leitor." },
  { since: 7, target: "/patients", title: "Consultas", text: "Na ficha ficam as consultas marcadas e as que já passaram. A próxima também aparece no Início." },
  { since: 7, target: "/patients", title: "Exames", text: "Na ficha ficam as fotos e os PDFs dos exames, para abrir ou baixar. Um valor só é salvo depois que uma pessoa confere." },
  { since: 7, writes: true, target: "/patients", title: "Link para o médico", text: "Na ficha, gere um link para o médico ver o relatório sem conta. Ele vence sozinho, e dá para revogar antes." },
  { since: 6, target: "/medications", title: "Remédios", text: "Com horários, cada dose aparece no Início, e quem der marca, para ninguém dar duas vezes." },
  { since: 7, target: "/medications", title: "Remédio acabando", text: "Com a quantidade em casa informada, o app avisa antes de acabar. É uma conta pelos horários: confira a caixa de vez em quando." },
  { since: 7, target: "/medications", title: "Exportar remédios", text: "Em “Exportar remédios”, mande a lista com doses e horários pelo WhatsApp, copie o texto ou baixe o PDF." },
  { since: 2, target: "/mais", title: "Mais", text: "A lixeira, a cópia dos seus dados e a ajuda, onde dá para rever este tour." },
  { since: 7, target: "/mais", title: "Claro ou escuro", text: "Em “Mais”, “Aparência” troca entre claro, escuro ou o que o aparelho estiver usando." },
];

export const TOUR_VERSION = Math.max(...PLACES.map((place) => place.since));

/** `seen` é a última versão vista; 0 é quem nunca viu e recebe o tour inteiro. */
export function stepsFor(viewOnly: boolean, seen: number, places: TourStep[] = PLACES): TourStep[] {
  const visible = viewOnly ? places.filter((place) => !place.writes) : places;
  if (seen > 0) return visible.filter((place) => place.since > seen);

  const intro = viewOnly ? "Veja o dia de quem você acompanha" : "Anote o dia de quem você cuida e leve um resumo para o médico";
  // A conta sai da lista (mais esta tela), para o texto não desencontrar do "Passo X de Y".
  const welcome = { since: 1, target: null, title: "Boas-vindas", text: `${intro}. São ${visible.length + 1} passos rápidos.` };
  return [welcome, ...visible];
}
