import { getUser } from "@/lib/auth/session";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { isTheme, type Theme } from "@/lib/theme";
import { headers } from "next/headers";
import { cache } from "react";

/**
 * O tema de quem faz a requisição, lido no servidor para a tela já abrir certa.
 * Sem sessão, ou sem a tabela, segue o aparelho: aparência nunca derruba o app.
 */
export const currentTheme = cache(async (): Promise<Theme> => {
  // Fora do try: no build, é este acesso que avisa o Next de que a tela é dinâmica.
  await headers();
  try {
    const user = await getUser();
    if (!user) return "system";
    const row = await prisma.userPreference.findUnique({ where: { userId: user.id } });
    return isTheme(row?.theme) ? row.theme : "system";
  } catch (error) {
    await captureError(error, "tema");
    return "system";
  }
});
