# 🩺 Medical Annotations

> **Sistema web mobile-first para registro e rastreamento de anotações médicas diárias de pacientes com IA integrada.**

[![CI](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/ci.yml/badge.svg)](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/ci.yml)
[![E2E Tests](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/e2e.yml/badge.svg)](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

## 🌐 Demonstração Online

**[medical-annotations.vercel.app](https://medical-annotations.vercel.app)**

## 📖 Sumário

- [Sobre](#-sobre)
- [Funcionalidades](#-funcionalidades)
- [Tecnologias (Tech Stack)](#-tecnologias-tech-stack)
- [Conta de Demonstração](#-conta-de-demonstração)
- [Implantação (Deployment)](#-implantação-deployment)

---

## 📖 Sobre

Este projeto é uma aplicação web mobile-first desenvolvida para profissionais de saúde registrarem e gerenciarem eficientemente dados de pacientes, anotações diárias e prontuários médicos, utilizando Inteligência Artificial para otimizar a documentação.

## ✨ Funcionalidades

- **Design Mobile-first**: Interface totalmente responsiva para uso perfeito em qualquer dispositivo.
- **Integração com IA (Groq)**: Gera resumos e insights médicos profissionais a partir de anotações brutas.
- **Gestão de Medicamentos**: Sistema dedicado para rastrear e atualizar a medicação dos pacientes.
- **Geração de PDF**: Crie e exporte facilmente prontuários e notas de pacientes em formato PDF.
- **Autenticação Segura**: Autenticação robusta e Row Level Security (RLS) via Supabase.
- **Arquitetura Multi-tenant**: Suporta múltiplos usuários mantendo a segregação de dados.

## 💻 Tecnologias (Tech Stack)

| Categoria | Tecnologia |
| :--- | :--- |
| **Frontend** | Next.js, React, Tailwind CSS |
| **Banco de Dados** | PostgreSQL, Supabase |
| **ORM** | Prisma |
| **IA** | Groq (para inferência ultrarrápida) |
| **CI/CD** | GitHub Actions |

## 🧪 Conta de Demonstração

Para recrutadores e avaliadores que desejam explorar a aplicação com dados preenchidos:

- **E-mail:** `teste@teste.com`
- **Senha:** `123`

---

## 🗄️ Migrations do banco

> **O banco de produção tem dados médicos reais.** Nunca rode `prisma db push`, `prisma migrate reset` ou `prisma migrate dev` contra ele: podem apagar tudo. O Prisma lê o `.env` sozinho, então confira para qual banco o seu `.env` aponta antes de qualquer comando.

| Situação | Comando |
| :--- | :--- |
| Banco vazio | `npx prisma migrate deploy` |
| Banco que já tem as tabelas (criadas antes de existirem migrations) | `npx prisma migrate resolve --applied 0_init` (uma vez) |
| Criar uma migration nova | `npx prisma migrate dev`, **só** contra um banco local descartável |

`resolve --applied` apenas registra a baseline em `_prisma_migrations`; não mexe nas tabelas. Antes de usar, confirme que o banco bate com o schema (somente leitura):

```bash
npx prisma migrate diff --from-url "$DIRECT_URL" --to-schema-datamodel prisma/schema.prisma
```

Não rode no Supabase de produção atual. A mudança para o Neon está em [docs/migracao-neon.md](docs/migracao-neon.md).

**Conferência somente leitura** (linhas, hash de ids e de conteúdo por tabela, sem imprimir conteúdo):

```bash
SOURCE_DATABASE_URL="..." TARGET_DATABASE_URL="..." npm run db:check
```

**Teste de fumaça de ponta a ponta** num Postgres local descartável, com auth falso:

```bash
SMOKE_DATABASE_URL="postgresql://postgres@localhost:5432/smoke" npm run test:smoke
```

---

## 🗑️ Lixeira, exportação e auditoria

- Excluir paciente, anotação, registro por horário ou medicamento só preenche `deletedAt`. O item vai para `/lixeira`, onde pode ser restaurado. A exclusão definitiva é manual e exige digitar `EXCLUIR`.
- `GET /api/export` baixa todos os dados do usuário logado em JSON, incluindo a lixeira.
- `audit_logs` registra quem, quando, o tipo do registro e o id. Nunca o conteúdo.
- O build de produção falha (conferência somente leitura, `scripts/check-schema.mjs`) se o banco ainda não tiver essas colunas, e o deploy anterior continua no ar.

## 🚀 Implantação (Deployment)

- **Frontend & Backend (Full Stack)**: Vercel
- **Banco de Dados**: Supabase

---

## 👤 Autor

**Felippe Fernandes**
- GitHub: [@felippe-fernandes](https://github.com/felippe-fernandes)
- LinkedIn: [Felippe Fernandes](https://www.linkedin.com/in/fernandes-felippe/)