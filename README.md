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
- [Running locally](#-running-locally)
- [Deployment](#-deployment)

---

## 📖 About

This project is a mobile-first web application designed for healthcare professionals to efficiently record and manage patient data, daily notes, and medical records, utilizing AI to streamline documentation.

## ✨ Features

- **Mobile-first Design**: Fully responsive interface for seamless use on any device.
- **AI Integration (Groq)**: Generates professional medical summaries and insights from raw notes.
- **Exams**: photo or PDF per patient in a private Cloudflare R2 bucket, with optional AI reading that a person confirms ([how it works](docs/exames.md), in Portuguese).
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

## 💻 Running locally

You need Node 22 and a disposable local PostgreSQL.

```bash
npm install
cp .env.example .env        # point DATABASE_URL and DIRECT_URL to your local database, set BETTER_AUTH_SECRET
npx prisma migrate deploy   # creates the tables
npm run dev
```

- Creating an account sends a confirmation email, so signing up needs `RESEND_API_KEY` and `EMAIL_FROM`. The other integrations are optional.
- New migration: `npx prisma migrate dev`. It can reset the database, so only run it against a disposable one. Prisma reads `.env` on its own: check where it points first.

| Check | Command |
| :--- | :--- |
| Lint | `npm run lint` |
| Types | `npx tsc --noEmit` |
| Unit tests | `npm test` |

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
- **Database**: Neon

---

## 👤 Author

**Felippe Fernandes**
- GitHub: [@felippe-fernandes](https://github.com/felippe-fernandes)
- LinkedIn: [Felippe Fernandes](https://www.linkedin.com/in/fernandes-felippe/)
