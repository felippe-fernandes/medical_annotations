"use client";

import { AuthCard } from "@/components/auth/AuthCard";
import { FormError } from "@/components/auth/FormError";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient, authErrorMessage, OFFLINE_MESSAGE } from "@/lib/auth/client";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) return setError("Senha curta demais. Use pelo menos 6 caracteres.");
    if (password !== confirmPassword) return setError("As duas senhas estão diferentes. Digite a mesma nas duas.");

    setLoading(true);
    try {
      const { error } = await authClient.signUp.email({
        email,
        password,
        // O app não pede nome; o campo é obrigatório no Better Auth.
        name: "",
        callbackURL: "/dashboard",
      });
      if (error) setError(authErrorMessage(error));
      else setSuccess(true);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthCard title="Falta um passo">
        <div role="status" className="space-y-3">
          <MailCheck aria-hidden className="size-10 text-success" />
          <p className="text-lg font-semibold">Conta criada com sucesso!</p>
          <p>
            Enviamos um e-mail para <strong className="break-all">{email}</strong>. Abra e toque no link para
            ativar a conta.
          </p>
          <p className="text-muted-foreground">Não chegou? Procure na pasta de spam.</p>
        </div>
        <Button asChild size="lg" block>
          <Link href="/login">Ir para Entrar</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Criar conta">
      <form onSubmit={handleRegister} className="space-y-4">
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
          hint="Pelo menos 6 caracteres."
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <PasswordField
          id="confirmPassword"
          label="Confirmar senha"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <FormError>{error}</FormError>

        <Button type="submit" size="lg" block disabled={loading}>
          {loading ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>

      <div className="border-t border-border pt-4">
        <Button asChild variant="outline" block>
          <Link href="/login">Já tenho conta: entrar</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
