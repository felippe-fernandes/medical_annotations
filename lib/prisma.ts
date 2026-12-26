import { BLOCKED_DATABASE_URL, previewDatabaseIsAllowed } from '@/lib/db/preview-guard'
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createClient() {
  if (previewDatabaseIsAllowed(process.env)) {
    return new PrismaClient({ log: ['error'] })
  }
  console.error('[db] Preview bloqueado: defina PREVIEW_DATABASE_HOST com o host do banco de desenvolvimento.')
  return new PrismaClient({ log: ['error'], datasourceUrl: BLOCKED_DATABASE_URL })
}

export const prisma = globalForPrisma.prisma ?? createClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
