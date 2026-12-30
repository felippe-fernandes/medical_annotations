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
}

export const PLACES: TourStep[] = [
  { since: 1, target: "anotar", title: "Anotar o dia", text: "Um toque abre a anotação de hoje. Marque sono, humor e o que aconteceu, e salve." },
  { since: 4, target: "/dashboard", title: "Início", text: "Mostra quem ainda falta anotar hoje, a próxima consulta e como foi a semana. As consultas se marcam na ficha do paciente." },
  { since: 3, target: "/patients", title: "Pacientes", text: "A ficha de cada pessoa. Quando o cuidado é dividido, o card avisa, a ficha mostra o seu nível (Administrador, Anotador ou Leitor) e o que os outros escreveram leva o nome deles." },
  { since: 5, target: "/medications", title: "Remédios", text: "O que está em uso. Com horários, cada dose aparece no Início, e quem der marca, com nome e hora, para ninguém dar duas vezes." },
  { since: 2, target: "/mais", title: "Mais", text: "Aqui você escolhe a aparência, clara ou escura. Também ficam a lixeira, a cópia dos dados e a ajuda, onde dá para rever este tour." },
];

export const TOUR_VERSION = Math.max(...PLACES.map((place) => place.since));

/** `seen` é a última versão vista; 0 é quem nunca viu e recebe o tour inteiro. */
export function stepsFor(viewOnly: boolean, seen: number, places: TourStep[] = PLACES): TourStep[] {
  // Quem só vê não tem o botão de anotar, então o tour não fala dele.
  const visible = viewOnly ? places.filter((place) => place.target !== "anotar") : places;
  if (seen > 0) return visible.filter((place) => place.since > seen);

  const intro = viewOnly ? "Veja o dia de quem você acompanha" : "Anote o dia de quem você cuida e leve um resumo para o médico";
  // A conta sai da lista (mais esta tela), para o texto não desencontrar do "Passo X de Y".
  const welcome = { since: 1, target: null, title: "Boas-vindas", text: `${intro}. São ${visible.length + 1} passos rápidos.` };
  return [welcome, ...visible];
}
