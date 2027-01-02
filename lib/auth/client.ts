import { PASSWORD_TOO_SHORT } from "@/lib/auth/password-rules";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

/* Cada frase diz o que aconteceu e o que fazer. A biblioteca responde em inglês. */
const MESSAGES: Record<string, string> = {
  EMAIL_NOT_VERIFIED: "Confirme seu e-mail antes de entrar. Enviamos um novo link para ele.",
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos. Confira e tente de novo, ou use “Esqueci minha senha”.",
  INVALID_EMAIL: "Esse e-mail não parece certo. Confira se não falta nada, como o @.",
  PASSWORD_TOO_SHORT,
  PASSWORD_TOO_LONG: "Senha longa demais. Use uma menor.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail. Volte e toque em Entrar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail. Volte e toque em Entrar.",
  INVALID_TOKEN: "Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.",
};

export const OFFLINE_MESSAGE = "Sem resposta do servidor. Confira a internet e tente de novo.";

/** Mensagem da tela para um erro do Better Auth. */
export function authErrorMessage(error: { code?: string; status?: number; message?: string }) {
  if (error.status === 429) return "Muitas tentativas. Espere um minuto e tente de novo.";
  if (!error.status) return OFFLINE_MESSAGE;
  return MESSAGES[error.code ?? ""] ?? "Não foi possível concluir. Tente de novo em alguns minutos.";
}
