import { auth } from "@/lib/auth/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

/** Usuário da requisição atual, ou null sem sessão válida. */
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, email, name, emailVerified } = session.user;
  return { id, email, name, emailVerified };
}

/** Para páginas protegidas: sem sessão, vai para o login. */
export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}
