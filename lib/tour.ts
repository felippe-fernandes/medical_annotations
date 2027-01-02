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
  /** O passo inteiro fala de algo que só quem anota faz. */
  writes?: true;
  /** Frase a mais do passo, só para quem anota. */
  writersText?: string;
  /** Só o dono da plataforma recebe. */
  owner?: true;
  /** Só para quem já viu o tour: na primeira vez o assunto vai dentro de outro passo. */
  newsOnly?: true;
}

export const PLACES: TourStep[] = [
  { since: 1, writes: true, target: "anotar", title: "Anotar o dia", text: "Um toque abre a anotação de hoje. Marque sono, humor e o que aconteceu, e salve." },
  { since: 7, target: "/dashboard", title: "Início", text: "Quem falta anotar, a próxima consulta e a semana. Pressão, banho e outros registros do dia ficam aqui e na ficha, com a hora e o nome de quem registrou." },
  { since: 7, target: "/patients", title: "Pacientes", text: "A ficha reúne alergias, contato de emergência, consultas e exames em foto ou PDF, e mostra o seu nível de acesso.", writersText: "Dela também saem o resumo com IA, em que você diz o que destacar, e o link para o médico ver o relatório sem conta." },
  { since: 9, writes: true, newsOnly: true, target: "/patients", title: "Resumo com destaque", text: "Na ficha, em “Resumo com IA”, diga o que quer destacar, como convulsões ou sono. O mesmo destaque é sugerido no link para o médico." },
  { since: 7, target: "/medications", title: "Remédios", text: "Cada dose com horário aparece no Início para marcar. Com a quantidade em casa informada, o app avisa antes de acabar. “Exportar remédios” leva a lista para o WhatsApp, texto ou PDF." },
  { since: 7, target: "/mais", title: "Mais", text: "Em “Aparência” você escolhe claro ou escuro. Aqui também ficam a lixeira, a cópia dos dados e a ajuda, onde dá para rever este tour." },
  { since: 8, owner: true, target: "/mais", title: "Ambiente", text: "Só você vê. Em “Mais”, “Ambiente” mostra se o banco e as integrações deste deploy estão em ordem. É só leitura." },
];

export const TOUR_VERSION = Math.max(...PLACES.map((place) => place.since));

/** `seen` é a última versão vista; 0 é quem nunca viu e recebe o tour inteiro. */
export function stepsFor(viewOnly: boolean, seen: number, places: TourStep[] = PLACES, owner = false): TourStep[] {
  const allowed = places.filter((place) => (owner || !place.owner) && !(viewOnly && place.writes));
  const visible = viewOnly
    ? allowed
    : allowed.map((place) => (place.writersText ? { ...place, text: `${place.text} ${place.writersText}` } : place));
  if (seen > 0) return visible.filter((place) => place.since > seen);
  const first = visible.filter((place) => !place.newsOnly);

  const intro = viewOnly ? "Veja o dia de quem você acompanha" : "Anote o dia de quem você cuida e leve um resumo para o médico";
  // A conta sai da lista (mais esta tela), para o texto não desencontrar do "Passo X de Y".
  const welcome = { since: 1, target: null, title: "Boas-vindas", text: `${intro}. São ${first.length + 1} passos rápidos.` };
  return [welcome, ...first];
}
