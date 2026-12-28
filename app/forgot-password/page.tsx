"use client";

import { AuthCard } from "@/components/auth/AuthCard";
import { FormError } from "@/components/auth/FormError";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient, authErrorMessage, OFFLINE_MESSAGE } from "@/lib/auth/client";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
      if (error) setError(authErrorMessage(error));
      else setSent(true);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Recuperar senha">
      {sent ? (
        // A mesma resposta para qualquer e-mail, para não revelar quem tem conta.
        <div role="status" className="space-y-3">
          <MailCheck aria-hidden className="size-10 text-success" />
          <p>
            Se existir uma conta para <strong className="break-all">{email}</strong>, enviamos um link para criar
            uma nova senha. Verifique também a pasta de spam.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="E-mail" htmlFor="email" hint="Enviamos um link para você criar uma senha nova.">
            <Input
              type="email"
              id="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="seu@email.com"
            />
          </Field>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" block disabled={loading}>
            {loading ? "Enviando..." : "Enviar link"}
          </Button>
        </form>
      )}
      <div className="border-t border-border pt-4">
        <Button asChild variant="outline" block>
          <Link href="/login">Voltar para Entrar</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
