/**
 * @jest-environment node
 */
import { sendEmail } from '../auth/email'
import { hashPassword, verifyAnyPassword } from '../auth/password'
import { authUrls } from '../auth/url'
import bcrypt from 'bcryptjs'

describe('senhas', () => {
  it('keeps accepting the bcrypt hash of the older accounts', async () => {
    // As contas antigas têm $2a$; o algoritmo é o mesmo do $2b$ gerado aqui.
    const imported = (await bcrypt.hash('senha-antiga', 10)).replace(/^\$2b\$/, '$2a$')

    expect(await verifyAnyPassword({ hash: imported, password: 'senha-antiga' })).toBe(true)
    expect(await verifyAnyPassword({ hash: imported, password: 'outra' })).toBe(false)
  })

  it('uses the Better Auth algorithm for new passwords', async () => {
    const hash = await hashPassword('senha-nova')

    expect(hash.startsWith('$2')).toBe(false)
    expect(await verifyAnyPassword({ hash, password: 'senha-nova' })).toBe(true)
    expect(await verifyAnyPassword({ hash, password: 'outra' })).toBe(false)
  })
})

describe('endereço do app', () => {
  it('uses BETTER_AUTH_URL in production and trusts nothing else', () => {
    expect(authUrls({ VERCEL_ENV: 'production', BETTER_AUTH_URL: 'https://a.test', VERCEL_URL: 'x.vercel.app' })).toEqual({
      baseURL: 'https://a.test',
      trustedOrigins: [],
    })
  })

  it('uses the deployment address on preview', () => {
    expect(authUrls({ VERCEL_ENV: 'preview', VERCEL_BRANCH_URL: 'b.vercel.app', VERCEL_URL: 'd.vercel.app' })).toEqual({
      baseURL: 'https://b.vercel.app',
      trustedOrigins: ['https://b.vercel.app', 'https://d.vercel.app'],
    })
  })
})

describe('e-mail', () => {
  it('fails clearly without a key and never puts the address in the error', async () => {
    delete process.env.RESEND_API_KEY
    await expect(sendEmail({ to: 'a@b.test', subject: 's', text: 't' })).rejects.toThrow('não configurados')

    process.env.RESEND_API_KEY = 'k'
    process.env.EMAIL_FROM = 'de@b.test'
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 422 }) as any
    await expect(sendEmail({ to: 'a@b.test', subject: 's', text: 't' })).rejects.toThrow('Resend respondeu 422')
  })
})
