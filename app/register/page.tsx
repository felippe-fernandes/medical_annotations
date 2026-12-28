"use client";

import { Logo } from "@/components/layout/Logo";
import { authClient, authErrorMessage } from "@/lib/auth/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast, { Toaster } from "react-hot-toast";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError("As senhas não coincidem");
      toast.error("As senhas não coincidem");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres");
      toast.error("A senha deve ter pelo menos 6 caracteres");
      setLoading(false);
      return;
    }

    const { error } = await authClient.signUp.email({
      email,
      password,
      // O app não pede nome; o campo é obrigatório no Better Auth.
      name: "",
      callbackURL: "/patients",
    });

    if (error) {
      setError(authErrorMessage(error));
      toast.error("Erro ao criar conta. Tente novamente.");
      setLoading(false);
    } else {
      setError(null);
      setSuccess(true);
      setLoading(false);
      toast.success("Conta criada com sucesso!", {
        duration: 6000,
      });
    }
  };

  return (
    <>
      <Toaster position="top-right" />
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="mb-8 flex justify-center">
            <Logo />
          </div>

          {/* Register Card */}
          <div className="bg-card rounded-lg shadow-lg p-8">
            <h1 className="text-2xl font-bold text-foreground mb-6 text-center">
              Criar Conta
            </h1>

            <form onSubmit={handleRegister} className="space-y-4">
              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-foreground mb-1"
                >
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

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-foreground mb-1"
                >
                  Senha
                </label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground"
                  placeholder="••••••••"
                />
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-foreground mb-1"
                >
                  Confirmar Senha
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground"
                  placeholder="••••••••"
                />
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 bg-destructive-soft border border-destructive rounded-lg">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {/* Success Message */}
              {success && (
                <div className="p-4 bg-success-soft border border-success rounded-lg">
                  <p className="text-sm font-medium text-success mb-2">
                    Conta criada com sucesso!
                  </p>
                  <p className="text-xs text-success">
                    Enviamos um email de confirmação para <strong>{email}</strong>
                  </p>
                  <p className="text-xs text-success mt-2">
                    Verifique sua caixa de entrada e clique no link de confirmação para ativar sua conta.
                  </p>
                  <p className="text-xs text-muted-foreground mt-3">
                    Não recebeu o email? Verifique sua pasta de spam.
                  </p>
                </div>
              )}

              {/* Submit Button */}
              {!success && (
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary text-primary-foreground py-3 px-4 rounded-lg hover:bg-primary/90 disabled:bg-secondary disabled:cursor-not-allowed transition-colors font-medium"
                >
                  {loading ? "Criando conta..." : "Criar Conta"}
                </button>
              )}

              {/* Login Button after success */}
              {success && (
                <Link
                  href="/login"
                  className="block w-full bg-primary text-primary-foreground text-center py-3 px-4 rounded-lg hover:bg-primary/90 transition-colors font-medium"
                >
                  Ir para Login
                </Link>
              )}
            </form>

            {/* Login Link */}
            {!success && (
              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  Já tem uma conta?{" "}
                  <Link
                    href="/login"
                    className="text-primary hover:text-primary font-medium"
                  >
                    Entrar
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
