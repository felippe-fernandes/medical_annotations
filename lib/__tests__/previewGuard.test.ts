import { previewDatabaseIsAllowed } from '@/lib/db/preview-guard'

const prod = 'postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres'
const dev = 'postgresql://u:p@ep-dev-123-pooler.us-east-1.aws.neon.tech/neondb'

describe('trava de banco em Preview', () => {
  it('não interfere fora de Preview', () => {
    expect(previewDatabaseIsAllowed({ VERCEL_ENV: 'production', DATABASE_URL: prod })).toBe(true)
    expect(previewDatabaseIsAllowed({ DATABASE_URL: prod })).toBe(true)
  })

  it('bloqueia Preview sem PREVIEW_DATABASE_HOST', () => {
    expect(previewDatabaseIsAllowed({ VERCEL_ENV: 'preview', DATABASE_URL: prod })).toBe(false)
    expect(previewDatabaseIsAllowed({ VERCEL_ENV: 'preview', DATABASE_URL: dev })).toBe(false)
  })

  it('bloqueia Preview apontando para outro host, inclusive o de produção', () => {
    const env = { VERCEL_ENV: 'preview', PREVIEW_DATABASE_HOST: 'ep-dev-123.us-east-1.aws.neon.tech' }
    expect(previewDatabaseIsAllowed({ ...env, DATABASE_URL: prod })).toBe(false)
    expect(previewDatabaseIsAllowed({ ...env, DATABASE_URL: 'não é url' })).toBe(false)
  })

  it('libera o host declarado, com ou sem -pooler', () => {
    expect(
      previewDatabaseIsAllowed({
        VERCEL_ENV: 'preview',
        PREVIEW_DATABASE_HOST: 'ep-dev-123.us-east-1.aws.neon.tech',
        DATABASE_URL: dev,
      })
    ).toBe(true)
  })
})
