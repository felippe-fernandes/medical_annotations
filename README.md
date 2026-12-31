# 🩺 Medical Notes

> **Mobile-first web system for recording and tracking daily medical notes for patients with integrated AI.**

[![CI](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/ci.yml/badge.svg)](https://github.com/felippe-fernandes/medical_annotations/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

## 🌐 Live Demo

**[medical-notes.felippefernandes.com](https://medical-notes.felippefernandes.com)**

## 📖 Table of Contents

- [About](#-about)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Deployment](#-deployment)

---

## 📖 About

This project is a mobile-first web application designed for healthcare professionals to efficiently record and manage patient data, daily notes, and medical records, utilizing AI to streamline documentation.

## ✨ Features

- **Mobile-first Design**: Fully responsive interface for seamless use on any device.
- **AI Integration (Groq)**: Generates professional medical summaries and insights from raw notes.
- **Exams**: photo or PDF per patient in a private Cloudflare R2 bucket, with optional AI reading that a person confirms ([setup](docs/exames.md), in Portuguese).
- **Environment page**: owner only (`PLATFORM_OWNER_EMAIL`), read only: database and schema, variables by name, integrations and totals.
- **Medication Management**: Dedicated system for tracking and updating patient medications.
- **PDF Generation**: Easily create and export patient records and notes into PDF format.
- **Secure Authentication**: Sign-in with Better Auth (email and password, verification and recovery by email). The API filters every query by the signed-in user.
- **Multi-tenant Architecture**: Supports multiple users while maintaining data segregation.

## 💻 Tech Stack

| Category | Technology |
| :--- | :--- |
| **Frontend** | Next.js, React, Tailwind CSS |
| **Database** | PostgreSQL (Neon) |
| **Authentication** | Better Auth, email through Resend |
| **ORM** | Prisma |
| **AI** | Groq (for ultra-fast inference) |
| **CI/CD** | GitHub Actions |

## 🗄️ Database migrations

> **The production database holds real medical data.** Never run `prisma db push`, `prisma migrate reset` or `prisma migrate dev` against it: they can erase it. Prisma reads `.env` on its own, so check which database your `.env` points to before any command.

| Situation | Command |
| :--- | :--- |
| Empty database | `npx prisma migrate deploy` |
| Database that already has the tables (created before migrations existed) | `npx prisma migrate resolve --applied 0_init` (once) |
| Creating a new migration | `npx prisma migrate dev`, **only** against a disposable local database |

`resolve --applied` only records the baseline in `_prisma_migrations`; it does not touch your tables. Before using it, confirm the database matches the schema (read only):

```bash
npx prisma migrate diff --from-url "$DIRECT_URL" --to-schema-datamodel prisma/schema.prisma
```

Do not run it on the current Supabase production database. The move to Neon and Better Auth is described in [docs/migracao-neon.md](docs/migracao-neon.md).

**Read-only check** (rows, ids and content hashes per table, no content printed):

```bash
SOURCE_DATABASE_URL="..." TARGET_DATABASE_URL="..." npm run db:check
```

**End-to-end smoke test** on a disposable local Postgres, with real sign-in and stubbed external services:

```bash
SMOKE_DATABASE_URL="postgresql://postgres@localhost:5432/smoke" npm run test:smoke
```

---

## 🗑️ Trash, export and audit

- Deleting a patient, note, hourly record or medication only sets `deletedAt`. The item goes to `/lixeira`, where it can be restored. Permanent deletion is manual and requires typing `EXCLUIR`.
- `GET /api/export` downloads all of the signed-in user's data as JSON, trash included.
- `audit_logs` records who, when, what kind of record and its id. Never the content.
- The production build fails (read only check, `scripts/check-schema.mjs`) if the database does not have these columns yet, so the previous deployment stays online.

## 🚀 Deployment

- **Frontend & Backend (Full Stack)**: Vercel
- **Database**: Neon. Production is still moving from Supabase ([guide](docs/migracao-neon.md), in Portuguese).

---

## 👤 Author

**Felippe Fernandes**
- GitHub: [@felippe-fernandes](https://github.com/felippe-fernandes)
- LinkedIn: [Felippe Fernandes](https://www.linkedin.com/in/fernandes-felippe/)
