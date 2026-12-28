"use client";

import { AuthCard } from "@/components/auth/AuthCard";
import { FormError } from "@/components/auth/FormError";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient, authErrorMessage, OFFLINE_MESSAGE } from "@/lib/auth/client";
import { capture, identify } from "@/lib/observability/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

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

    try {
      const { data, error } = await authClient.signIn.email({
        email,
        password,
        // Se o e-mail ainda não foi confirmado, o novo link leva para cá.
        callbackURL: "/dashboard",
      });

      if (error) {
        setError(authErrorMessage(error));
        setLoading(false);
        return;
      }

      identify(data.user.id);
      capture("login_concluido");
      toast.success("Você entrou.");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(OFFLINE_MESSAGE);
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Entrar">
      <form onSubmit={handleLogin} className="space-y-4">
        <Field label="E-mail" htmlFor="email">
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

        <PasswordField
          id="password"
          label="Senha"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <FormError>{error}</FormError>

        <Button type="submit" size="lg" block disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </form>

      <div className="space-y-2 border-t border-border pt-4">
        <Button asChild variant="outline" block>
          <Link href="/forgot-password">Esqueci minha senha</Link>
        </Button>
        <Button asChild variant="outline" block>
          <Link href="/register">Criar conta</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
