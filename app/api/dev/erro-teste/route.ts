import { getUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Erro de propósito para conferir o Sentry. Só em desenvolvimento e Preview, e só com
 * sessão. Em produção e sem login responde 404.
 *
 * Sem parâmetro, a mensagem leva dados pessoais inventados, que têm de chegar mascarados.
 * Com `?tipo=banco`, um erro real do Prisma, que tem de chegar com código, tabela e operação.
 */
export async function GET(request: Request) {
  const notFound = () => new Response("Não encontrado.", { status: 404 });
  if (process.env.VERCEL_ENV === "production") return notFound();

  const user = await getUser();
  if (!user) return notFound();

  if (new URL(request.url).searchParams.get("tipo") === "banco") {
    // Atualiza uma linha que não existe: nada é gravado.
    await prisma.rateLimit.update({ where: { key: "erro-de-teste-inexistente" }, data: { count: 0 } });
  }
  throw new Error(
    'Erro de teste: failed to save "Maria Sintética" (maria.sintetica@exemplo.test, (11) 90000-0000)'
  );
}
