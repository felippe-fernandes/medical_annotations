import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

/** Mensagem da tela para um erro do Better Auth. */
export function authErrorMessage(error: { code?: string; status?: number; message?: string }) {
  if (error.status === 429) return "Muitas tentativas. Espere um minuto e tente de novo.";
  if (error.code === "EMAIL_NOT_VERIFIED") {
    return "Confirme seu e-mail antes de entrar. Enviamos um novo link para ele.";
  }
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "E-mail ou senha incorretos.";
  return error.message || "Não foi possível concluir. Tente de novo em alguns minutos.";
}
