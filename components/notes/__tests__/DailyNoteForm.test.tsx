/**
 * @jest-environment <rootDir>/test/jsdom-sao-paulo.js
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PUT } from '@/app/api/notes/[id]/route'
import { DailyNoteForm } from '@/components/notes/DailyNoteForm'
import { prisma } from '@/lib/prisma'

const mockRouter = { push: jest.fn(), refresh: jest.fn(), back: jest.fn() }
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }))

const db = prisma as unknown as { dailyNote: { findUnique: jest.Mock; update: jest.Mock } }

const reply = (status: number, body: unknown = {}) => ({
  ok: status < 300,
  status,
  json: async () => body,
})

type Call = { method: string; url: string; body: any }
let calls: Call[]

/** Troca o fetch do navegador. `handlers` responde às escritas; medicamentos vêm de `meds`. */
function mockFetch(handler: (call: Call) => unknown, meds: unknown[] = []) {
  calls = []
  global.fetch = jest.fn(async (url: any, init?: any) => {
    const call = { method: init?.method ?? 'GET', url: String(url), body: init?.body && JSON.parse(init.body) }
    if (call.url.startsWith('/api/medications')) return reply(200, meds)
    calls.push(call)
    return handler(call)
  }) as unknown as typeof fetch
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement
const details = () => screen.getByPlaceholderText('Observações adicionais...') as HTMLTextAreaElement
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^(Salvar anotação|Salvar alterações|Tentar salvar de novo)$/ }))

function addHourly(description: string) {
  // O formulário esvazia a hora depois de cada registro adicionado.
  fireEvent.change(screen.getByPlaceholderText('Hora'), { target: { value: '08:00' } })
  fireEvent.change(screen.getByPlaceholderText('Descrição do registro...'), { target: { value: description } })
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Registro' }))
}

beforeEach(() => {
  jest.clearAllMocks()
  localStorage.clear()
  global.alert = jest.fn()
  // Sem isto o teste não prova nada sobre o fuso.
  expect(new Date('2026-03-10T00:00:00Z').getTimezoneOffset()).toBe(180)
})

describe('data da anotação ao editar', () => {
  let stored: any

  const save = (data: string) => {
    stored = {
      id: 'n1', patientId: 'p1', data: new Date(data), horaDormiu: null, horaAcordou: null,
      humor: null, detalhesExtras: 'original', tags: [],
    }
    db.dailyNote.findUnique.mockImplementation(async () => ({ ...stored, patient: { userId: 'test-user-id' } }))
    db.dailyNote.update.mockImplementation(async ({ data: changes }: any) => {
      // Como no Prisma: campo undefined não é alterado.
      for (const [key, value] of Object.entries(changes)) if (value !== undefined) stored[key] = value
      return stored
    })
    // O formulário chama a rota de verdade, com o banco em memória.
    mockFetch((call) =>
      PUT(new Request(`http://localhost${call.url}`, { method: 'PUT', body: JSON.stringify(call.body) }), {
        params: Promise.resolve({ id: 'n1' }),
      })
    )
  }

  async function edit(change: () => void = () => {}) {
    mockRouter.push.mockClear()
    const view = render(<DailyNoteForm patientId="p1" initialData={{ ...stored }} />)
    const shown = field('data').value
    change()
    submit()
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    view.unmount()
    return shown
  }

  it.each([
    ['recém-criada (meio-dia UTC)', '2026-03-10T12:00:00.000Z'],
    ['já editada antes (meia-noite UTC)', '2026-03-10T00:00:00.000Z'],
  ])('não muda em 3 edições seguidas, nota %s', async (_name, original) => {
    save(original)

    const shown = [
      await edit(),
      await edit(() => fireEvent.change(details(), { target: { value: 'só o texto mudou' } })),
      await edit(),
    ]

    expect(shown).toEqual(['10/03/2026', '10/03/2026', '10/03/2026'])
    expect(stored.data.toISOString()).toBe(original)
    expect(stored.detalhesExtras).toBe('só o texto mudou')
  })

  it('muda quando a pessoa escolhe outro dia, e continua lá', async () => {
    save('2026-03-10T12:00:00.000Z')

    await edit(() => fireEvent.change(field('data'), { target: { value: '08/03/2026' } }))

    expect(stored.data.toISOString().slice(0, 10)).toBe('2026-03-08')
    expect(await edit()).toBe('08/03/2026')
    expect(stored.data.toISOString().slice(0, 10)).toBe('2026-03-08')
  })
})

describe('registro por horário que falha ao salvar', () => {
  const hourlyPosts = () => calls.filter((c) => c.url.endsWith('/hourly'))
  const noteWrites = () => calls.filter((c) => !c.url.endsWith('/hourly')).map((c) => `${c.method} ${c.url}`)

  function server(hourly: (call: Call) => unknown) {
    mockFetch((call) => {
      if (call.url.endsWith('/hourly')) return hourly(call)
      return reply(call.method === 'POST' ? 201 : 200, { id: 'n9' })
    })
  }

  it.each([
    ['o servidor responde erro', () => reply(500)],
    ['a rede cai', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a sessão expirou', () => reply(401)],
  ])('mostra o erro e mantém o que foi digitado quando %s', async (_name, failure) => {
    server(failure)
    render(<DailyNoteForm patientId="p1" />)
    addHourly('registro importante')
    fireEvent.change(details(), { target: { value: 'detalhe digitado' } })

    submit()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByDisplayValue('registro importante')).toBeInTheDocument()
    expect(details().value).toBe('detalhe digitado')
    expect(mockRouter.push).not.toHaveBeenCalled()
  })

  it('deixa corrigir e tentar de novo sem duplicar a anotação nem o que já foi salvo', async () => {
    let failing = true
    server((call) =>
      failing && call.body.descricao === 'segundo' ? reply(500) : reply(201, { id: `h-${call.body.descricao}` })
    )
    render(<DailyNoteForm patientId="p1" />)
    addHourly('primeiro')
    addHourly('segundo')
    submit()
    await screen.findByRole('alert')

    failing = false
    fireEvent.change(screen.getByDisplayValue('segundo'), { target: { value: 'segundo corrigido' } })
    submit()

    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/patients/p1/notes/n9'))
    expect(noteWrites()).toEqual(['POST /api/notes', 'PUT /api/notes/n9'])
    expect(hourlyPosts().map((c) => c.body.descricao)).toEqual(['primeiro', 'segundo', 'segundo corrigido'])
  })

  it('não sai da tela se a sessão também expirou na nova tentativa', async () => {
    let expired = false
    mockFetch((call) => {
      if (call.url.endsWith('/hourly')) return reply(500)
      return expired ? reply(401) : reply(201, { id: 'n9' })
    })
    render(<DailyNoteForm patientId="p1" />)
    addHourly('registro importante')
    submit()
    await screen.findByRole('alert')

    expired = true
    submit()

    expect(await screen.findByText(/Nada foi salvo agora/)).toBeInTheDocument()
    expect(screen.getByDisplayValue('registro importante')).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/auth/logout')).toBe(false)
  })

  it('apaga um registro já salvo de uma anotação recém-criada pelo caminho certo', async () => {
    server((call) => (call.body?.descricao === 'segundo' ? reply(500) : reply(201, { id: 'h1' })))
    render(<DailyNoteForm patientId="p1" />)
    addHourly('primeiro')
    addHourly('segundo')
    submit()
    await screen.findByRole('alert')

    // Os dois são das 08:00; o primeiro da lista é o 'primeiro'.
    fireEvent.click(screen.getAllByRole('button', { name: 'Excluir registro das 08:00' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Sim, excluir' }))

    await waitFor(() => expect(screen.queryByText('primeiro')).not.toBeInTheDocument())
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', url: '/api/notes/n9/hourly/h1' })
  })
})

describe('botão de medicamentos ativos', () => {
  const meds = [{ nome: 'Sintetico', dosagem: '10mg', frequencia: '1x ao dia', ativo: true }]
  const block = 'Medicamentos em uso:\n- Sintetico (10mg) - 1x ao dia'
  const useButton = async () =>
    fireEvent.click(await screen.findByRole('button', { name: /Adicionar Medicamentos Ativos/ }))

  it('mantém o que foi digitado e não repete a lista no segundo toque', async () => {
    mockFetch(() => reply(200), meds)
    render(<DailyNoteForm patientId="p1" />)
    fireEvent.change(details(), { target: { value: 'texto digitado' } })

    await useButton()
    await useButton()

    expect(details().value).toBe(`${block}\n\ntexto digitado`)
  })

  it('mantém o texto alterado numa anotação existente', async () => {
    mockFetch(() => reply(200), meds)
    render(
      <DailyNoteForm
        patientId="p1"
        initialData={{
          id: 'n1', data: new Date('2026-03-10T12:00:00Z'), horaDormiu: null, horaAcordou: null,
          humor: null, detalhesExtras: 'salvo antes', tags: [],
        }}
      />
    )
    fireEvent.change(details(), { target: { value: 'salvo antes, mais o que digitei agora' } })

    await useButton()

    expect(details().value).toBe(`${block}\n\nsalvo antes, mais o que digitei agora`)
  })
})

describe('rascunho neste aparelho', () => {
  const stored = () => Object.keys(localStorage).filter((key) => key.startsWith('medical-notes:rascunho:'))
  const note = {
    id: 'n1', data: new Date('2026-03-10T12:00:00Z'), horaDormiu: null, horaAcordou: null,
    humor: null, detalhesExtras: 'salvo', tags: [],
  }
  const reopen = (props: Partial<Parameters<typeof DailyNoteForm>[0]> = {}) =>
    render(<DailyNoteForm patientId="p1" {...props} />)

  beforeEach(() => mockFetch(() => reply(201, { id: 'n9' })))

  it('volta com o que foi digitado depois de fechar a tela', () => {
    const view = reopen()
    fireEvent.change(details(), { target: { value: 'não salvei ainda' } })
    addHourly('registro do rascunho')
    fireEvent.click(screen.getByRole('button', { name: 'Ansiedade' }))
    view.unmount()

    reopen()

    expect(details().value).toBe('não salvei ainda')
    expect(screen.getByText('registro do rascunho')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ansiedade' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Recuperamos o que você não tinha salvo.')).toBeInTheDocument()
  })

  it('não guarda nada se nada foi digitado, e some ao descartar', () => {
    reopen()
    expect(stored()).toEqual([])

    fireEvent.change(details(), { target: { value: 'x' } })
    expect(stored()).toHaveLength(1)
    fireEvent.change(details(), { target: { value: '' } })
    expect(stored()).toEqual([])
  })

  it('some depois de salvar', async () => {
    reopen()
    fireEvent.change(details(), { target: { value: 'vai ser salvo' } })
    submit()

    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    expect(stored()).toEqual([])
  })

  it('não passa por cima de uma anotação que mudou no servidor', () => {
    const view = reopen({ initialData: note })
    fireEvent.change(details(), { target: { value: 'edição que ficou no aparelho' } })
    view.unmount()

    reopen({ initialData: { ...note, detalhesExtras: 'alterado em outro aparelho' } })

    expect(details().value).toBe('alterado em outro aparelho')
    expect(screen.queryByText('Recuperamos o que você não tinha salvo.')).not.toBeInTheDocument()
  })

  it('não envia se há um registro digitado e não adicionado', async () => {
    reopen()
    fireEvent.change(screen.getByPlaceholderText('Descrição do registro...'), { target: { value: 'esqueci' } })
    submit()

    expect(await screen.findByText(/não adicionou/)).toBeInTheDocument()
    expect(calls).toEqual([])
  })

  it('avisa antes de duplicar o dia e leva para a edição', () => {
    reopen({ existing: [{ id: 'n7', day: '2026-03-10' }] })
    fireEvent.change(field('data'), { target: { value: '10/03/2026' } })

    expect(screen.getByRole('link', { name: 'Editar a anotação desse dia' })).toHaveAttribute(
      'href',
      '/patients/p1/notes/n7/edit'
    )
  })
})
