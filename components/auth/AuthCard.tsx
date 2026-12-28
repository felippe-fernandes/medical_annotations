import { Logo } from "@/components/layout/Logo";

/** Mesmo visual das telas de entrar e criar conta. */
export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="bg-slate-800 rounded-lg shadow-lg p-8">
          <h1 className="text-2xl font-bold text-slate-100 mb-6 text-center">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
