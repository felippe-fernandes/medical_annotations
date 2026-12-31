/**
 * @jest-environment node
 */
import { databaseHost, expectedTables, missingFromDatabase, settingGroups } from '@/lib/admin/environment'
import { isPlatformOwner } from '@/lib/admin/owner'
import { Prisma } from '@prisma/client'

describe('dono da plataforma', () => {
  const before = process.env.PLATFORM_OWNER_EMAIL
  afterEach(() => {
    process.env.PLATFORM_OWNER_EMAIL = before
  })

  it('é só o e-mail da variável, confirmado', () => {
    process.env.PLATFORM_OWNER_EMAIL = ' Dono@Exemplo.test '
    expect(isPlatformOwner({ email: 'dono@exemplo.test', emailVerified: true })).toBe(true)
    expect(isPlatformOwner({ email: 'dono@exemplo.test', emailVerified: false })).toBe(false)
    expect(isPlatformOwner({ email: 'outra@exemplo.test', emailVerified: true })).toBe(false)
    expect(isPlatformOwner(null)).toBe(false)
  })

  it('não existe sem a variável', () => {
    delete process.env.PLATFORM_OWNER_EMAIL
    expect(isPlatformOwner({ email: '', emailVerified: true })).toBe(false)
  })
})

it('da connection string sai só o servidor', () => {
  expect(databaseHost('postgresql://usuario:segredo@ep-x.neon.tech:5432/banco?sslmode=require')).toBe('ep-x.neon.tech')
  expect(databaseHost('segredo solto')).toBe('não identificado')
  expect(databaseHost(undefined)).toBe('não identificado')
})

it('aponta a tabela e a coluna que o código usa e o banco não tem', () => {
  const expected = expectedTables(Prisma.dmmf.datamodel.models)
  const all = expected.flatMap(({ table, columns }) => columns.map((column_name) => ({ table_name: table, column_name })))
  expect(missingFromDatabase(expected, all)).toEqual([])

  const old = all.filter((row) => row.table_name !== 'exams' && !(row.table_name === 'report_links' && row.column_name === 'examIds'))
  expect(missingFromDatabase(expected, old).sort()).toEqual(['coluna report_links.examIds', 'tabela exams'])
})

it('mostra presença, nunca valor, e não reclama do PostHog fora de produção', () => {
  const groups = settingGroups({ R2_BUCKET: 'valor-secreto', VERCEL_ENV: 'preview' })
  expect(JSON.stringify(groups)).not.toContain('valor-secreto')
  const light = (name: string) => groups.find((group) => group.name.startsWith(name))?.light
  expect(light('Essencial')).toBe('bad')
  expect(light('R2')).toBe('warn')
  expect(light('PostHog')).toBe('ok')
  expect(settingGroups({ VERCEL_ENV: 'production' }).find((group) => group.name.startsWith('PostHog'))?.light).toBe('warn')
})
