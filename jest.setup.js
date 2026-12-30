import '@testing-library/jest-dom'
import { TextEncoder, TextDecoder } from 'util'

// Polyfill for TextEncoder/TextDecoder
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Mock global Request and Response for Next.js API routes
global.Request = class Request {
  constructor(url, init) {
    this.url = url
    this.method = init?.method || 'GET'
    this.headers = new Map(Object.entries(init?.headers || {}))
    this._bodyInit = init?.body
  }

  async json() {
    return JSON.parse(this._bodyInit)
  }
}

global.Response = class Response {
  constructor(body, init) {
    this.body = body
    this.status = init?.status || 200
    this.ok = this.status >= 200 && this.status < 300
    this.headers = new Map(Object.entries(init?.headers || {}))
  }

  async json() {
    return JSON.parse(this.body)
  }

  static json(data, init) {
    return new Response(JSON.stringify(data), {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  }
}

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      pathname: '/',
      query: {},
      asPath: '/',
      route: '/',
    }
  },
  usePathname() {
    return '/'
  },
  useSearchParams() {
    return new URLSearchParams()
  },
  notFound: jest.fn(),
  redirect: jest.fn(),
}))

// Sessão: por padrão há um usuário logado. Os testes trocam com getUser.mockResolvedValue.
jest.mock('@/lib/auth/session', () => ({
  getUser: jest.fn(() => Promise.resolve({ id: 'test-user-id', email: 'test@example.com' })),
}))

jest.mock('@/lib/auth/client', () => ({
  authClient: {
    signIn: { email: jest.fn() },
    signUp: { email: jest.fn() },
    signOut: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
    useSession: jest.fn(() => ({ data: null, isPending: false })),
  },
  authErrorMessage: jest.fn(() => 'erro'),
}))

// Mock Prisma
jest.mock('@/lib/prisma', () => {
  const prisma = {
    patient: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    dailyNote: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    hourlyNote: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    tag: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    auditLog: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  }
  prisma.dailyNote.groupBy = jest.fn()
  prisma.hourlyNote.findFirst = jest.fn()
  prisma.medication = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  }
  prisma.dailyNoteVersion = { create: jest.fn() }
  prisma.medicationDose = { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() }
  prisma.appointment = { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() }
  prisma.reportLink = { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() }
  prisma.medicationStock = { create: jest.fn() }
  prisma.exam = { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() }
  prisma.quickRecord = { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() }
  prisma.user = { findUnique: jest.fn(), findMany: jest.fn() }
  prisma.patientMember = { updateMany: jest.fn(), count: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() }
  prisma.$queryRaw = jest.fn()
  // A transação roda o callback com o mesmo objeto, então os testes veem as chamadas.
  prisma.$transaction = jest.fn((run) => run(prisma))
  return { prisma }
})

// Suppress console errors in tests
global.console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
}
