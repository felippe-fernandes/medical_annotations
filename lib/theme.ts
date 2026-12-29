/** Aparência escolhida pela pessoa. "system" segue o aparelho e é o padrão. */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);

/** Cor da barra do navegador em cada tema: o fundo das telas. */
export const BAR_COLOR = { light: "#ffffff", dark: "#10141c" };

/** Aplica na hora, sem esperar o servidor. Em "system" quem decide é o CSS. */
export function applyTheme(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
