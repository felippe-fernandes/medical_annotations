/**
 * Dono da plataforma: o e-mail de PLATFORM_OWNER_EMAIL, já confirmado. Não é um nível de acesso a
 * paciente e não abre dado de ninguém: só a página Ambiente. Sem a variável, ninguém é dono.
 */
export function isPlatformOwner(user: { email?: string; emailVerified?: boolean } | null): boolean {
  const owner = process.env.PLATFORM_OWNER_EMAIL?.trim().toLowerCase();
  return !!owner && user?.emailVerified === true && user.email?.toLowerCase() === owner;
}
