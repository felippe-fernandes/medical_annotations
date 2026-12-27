import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Erro de propósito para conferir o Sentry. Só em desenvolvimento e Preview, e só com
 * sessão. Em produção e sem login responde 404.
 */
export async function GET() {
  const notFound = () => new Response("Não encontrado.", { status: 404 });
  if (process.env.VERCEL_ENV === "production") return notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return notFound();

  throw new Error("Erro de teste de observabilidade");
}
