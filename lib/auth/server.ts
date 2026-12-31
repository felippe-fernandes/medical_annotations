import { sendEmail } from "@/lib/auth/email";
import { hashPassword, verifyAnyPassword } from "@/lib/auth/password";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password-rules";
import { consume } from "@/lib/auth/rate-limit";
import { authUrls } from "@/lib/auth/url";
import { linkInvites } from "@/lib/db/invites";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

const DAY = 60 * 60 * 24;
const shortName = (name: string) => (name ?? "").trim().slice(0, 60);

export const auth = betterAuth({
  appName: "Medical Notes",
  ...authUrls(process.env),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    password: { hash: hashPassword, verify: verifyAnyPassword },
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Redefinir sua senha do Medical Notes",
        text: `Para criar uma nova senha, abra o link abaixo. Ele vale por 1 hora.\n\n${url}\n\nSe você não pediu, ignore este e-mail.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Confirme seu e-mail no Medical Notes",
        text: `Para entrar no Medical Notes, confirme seu e-mail:\n\n${url}\n\nSe você não criou uma conta, ignore este e-mail.`,
      });
    },
  },
  session: { expiresIn: 30 * DAY, updateAge: DAY },
  databaseHooks: {
    // O nome aparece para outras pessoas: sem espaços sobrando e com tamanho de nome.
    user: {
      create: { before: async (user) => ({ data: { ...user, name: shortName(user.name) } }) },
      update: {
        before: async (user) => ({ data: typeof user.name === "string" ? { ...user, name: shortName(user.name) } : user }),
      },
    },
    session: {
      create: {
        after: async (session) => {
          // Se falhar, a pessoa entra mesmo assim e o próximo login tenta de novo.
          await linkInvites(session.userId).catch((error) => captureError(error, "auth:vincular-convite"));
        },
      },
    },
  },
  // No banco, porque em serverless a memória não é compartilhada entre instâncias.
  rateLimit: {
    enabled: true,
    // O armazenamento é o nosso: uma falha do banco aqui não derruba o login.
    customStorage: { consume },
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 60, max: 3 },
      "/reset-password": { window: 60, max: 5 },
      "/send-verification-email": { window: 60, max: 3 },
    },
  },
  // Só a mensagem: os detalhes da biblioteca podem trazer o e-mail da pessoa.
  logger: {
    log: (level, message) => {
      if (level === "error" || level === "warn") console[level](`[auth] ${message}`);
    },
  },
  telemetry: { enabled: false },
  // Precisa ser o último plugin: renova o cookie da sessão nas rotas do app.
  plugins: [nextCookies()],
});
