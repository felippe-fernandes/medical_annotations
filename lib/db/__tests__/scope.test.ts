/**
 * @jest-environment node
 */
import { anyPatient, compartilhamento, nivelDe, pode, type Nivel } from '@/lib/db/scope'

const NIVEIS: Nivel[] = ['parente', 'cuidadora', 'admin']
const patient = (...members: { userId: string | null; nivel: Nivel; removedAt: Date | null }[]) => ({
  userId: 'dona',
  members,
})
const allowed = (userId: string, record: ReturnType<typeof patient>) => NIVEIS.filter((nivel) => pode(userId, nivel, record))

describe('níveis de acesso ao paciente', () => {
  it('quem criou pode tudo, sem precisar de vínculo', () => {
    expect(allowed('dona', patient())).toEqual(NIVEIS)
  })

  it.each([
    ['parente', ['parente']],
    ['cuidadora', ['parente', 'cuidadora']],
    ['admin', NIVEIS],
  ] as const)('%s faz o próprio nível e os abaixo', (nivel, expected) => {
    expect(allowed('ana', patient({ userId: 'ana', nivel, removedAt: null }))).toEqual(expected)
  })

  it('removido, convite ainda não aceito e vínculo de outra pessoa não valem nada', () => {
    expect(allowed('ana', patient({ userId: 'ana', nivel: 'admin', removedAt: new Date() }))).toEqual([])
    expect(allowed('ana', patient({ userId: null, nivel: 'admin', removedAt: null }))).toEqual([])
    expect(allowed('ana', patient({ userId: 'bia', nivel: 'admin', removedAt: null }))).toEqual([])
    expect(allowed('ana', patient())).toEqual([])
  })

  it('o filtro do banco exige vínculo ativo de nível suficiente', () => {
    expect(anyPatient('ana', 'cuidadora')).toEqual({
      OR: [
        { userId: 'ana' },
        { members: { some: { userId: 'ana', removedAt: null, nivel: { in: ['cuidadora', 'admin'] } } } },
      ],
    })
  })
})

describe('o que a tela mostra', () => {
  const com = (nivel: Nivel, removedAt: Date | null = null) => patient({ userId: 'bia', nivel, removedAt })

  it('o nível de quem vê', () => {
    expect(nivelDe('dona', patient())).toBe('admin')
    expect(nivelDe('bia', com('parente'))).toBe('parente')
    expect(nivelDe('bia', com('cuidadora'))).toBe('cuidadora')
    expect(nivelDe('bia', com('admin'))).toBe('admin')
  })

  it('o selo de compartilhado', () => {
    expect(compartilhamento('dona', { userId: 'dona', _count: { members: 0 } })).toBeNull()
    expect(compartilhamento('dona', { userId: 'dona', _count: { members: 1 } })).toBe('compartilhado')
    expect(compartilhamento('bia', { userId: 'dona', _count: { members: 1 } })).toBe('recebido')
  })
})
