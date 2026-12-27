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
        <p role="status" className="text-sm text-slate-300">
          Se existir uma conta para <strong>{email}</strong>, enviamos um link para criar uma nova senha.
          Verifique também a pasta de spam.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-100"
              placeholder="seu@email.com"
            />
          </div>
          {error && (
            <p role="alert" className="p-3 bg-red-900/50 border border-red-500 rounded-lg text-sm text-red-200">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {loading ? "Enviando..." : "Enviar link"}
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-blue-400 hover:text-blue-300 font-medium">
          Voltar para Entrar
        </Link>
      </p>
    </AuthCard>
  );
}
