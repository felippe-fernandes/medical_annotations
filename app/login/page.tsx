"use client";

import { capture, identify } from "@/lib/observability/client";
import { Logo } from "@/components/layout/Logo";
import { authClient, authErrorMessage } from "@/lib/auth/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast, { Toaster } from "react-hot-toast";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error } = await authClient.signIn.email({
      email,
      password,
      // Se o e-mail ainda não foi confirmado, o novo link leva para cá.
      callbackURL: "/patients",
    });

    if (error) {
      setError(authErrorMessage(error));
      toast.error("Erro ao fazer login. Verifique suas credenciais.");
      setLoading(false);
    } else {
      identify(data.user.id);
      capture("login_concluido");
      toast.success("Login realizado com sucesso!");
      router.push("/patients");
      router.refresh();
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

          {/* Login Card */}
          <div className="bg-card rounded-lg shadow-lg p-8">
            <h1 className="text-2xl font-bold text-foreground mb-6 text-center">
              Entrar
            </h1>

            <form onSubmit={handleLogin} className="space-y-4">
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

              <div className="text-right">
                <Link href="/forgot-password" className="text-sm text-primary hover:text-primary">
                  Esqueci minha senha
                </Link>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 bg-destructive-soft border border-destructive rounded-lg">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-primary-foreground py-3 px-4 rounded-lg hover:bg-primary/90 disabled:bg-secondary disabled:cursor-not-allowed transition-colors font-medium"
              >
                {loading ? "Entrando..." : "Entrar"}
              </button>
            </form>

            {/* Register Link */}
            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Não tem uma conta?{" "}
                <Link
                  href="/register"
                  className="text-primary hover:text-primary font-medium"
                >
                  Criar conta
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
