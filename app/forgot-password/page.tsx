"use client";

import { AuthCard } from "@/components/auth/AuthCard";
import { authClient, authErrorMessage } from "@/lib/auth/client";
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
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setLoading(false);
    if (error) setError(authErrorMessage(error));
    else setSent(true);
  };

  return (
    <AuthCard title="Recuperar senha">
      {sent ? (
        // A mesma resposta para qualquer e-mail, para não revelar quem tem conta.
        <p role="status" className="text-sm text-foreground">
          Se existir uma conta para <strong>{email}</strong>, enviamos um link para criar uma nova senha.
          Verifique também a pasta de spam.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">
              Email
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground"
              placeholder="seu@email.com"
            />
          </div>
          {error && (
            <p role="alert" className="p-3 bg-destructive-soft border border-destructive rounded-lg text-sm text-destructive">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground py-3 px-4 rounded-lg hover:bg-primary/90 disabled:bg-secondary disabled:cursor-not-allowed transition-colors font-medium"
          >
            {loading ? "Enviando..." : "Enviar link"}
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-primary hover:text-primary font-medium">
          Voltar para Entrar
        </Link>
      </p>
    </AuthCard>
  );
}
