import { emergencyContact, hasHealth, parseHealth, pickHealth } from '@/lib/health'

it('tudo é opcional, e campo vazio fica sem valor', () => {
  const info = parseHealth({})
  expect(info).toEqual(pickHealth({}))
  expect(hasHealth(pickHealth({}))).toBe(false)
  expect(hasHealth(pickHealth({ alergias: 'pó' }))).toBe(true)
})

it('aceita telefone como as pessoas digitam', () => {
  for (const contatoTelefone of ['(11) 98888-7777', '+55 11 3333.4444']) {
    expect(parseHealth({ contatoTelefone })).toMatchObject({ contatoTelefone })
  }
})

it('monta o contato só com o que foi informado', () => {
  const contact = (fields: Parameters<typeof pickHealth>[0]) => emergencyContact(pickHealth(fields))
  expect(contact({ contatoNome: 'João', contatoRelacao: 'filho', contatoTelefone: '11 98888-7777' })).toBe('João (filho), 11 98888-7777')
  expect(contact({ contatoRelacao: 'vizinha' })).toBe('vizinha')
  expect(contact({})).toBe('')
})
