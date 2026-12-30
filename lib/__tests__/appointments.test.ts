import { appointmentTitle, changes, reportAppointments, splitAppointments } from '@/lib/appointments'
import { appointmentDay } from '@/lib/friendlyDate'
import { lastConsultDay } from '@/lib/period'

const at = (date: string, time: string, status = 'agendada') => ({
  date, time, status, specialty: null, professional: null, place: null, notes: null,
})

it('separa as próximas, a mais perto primeiro, do resto', () => {
  const list = [
    at('2027-01-20', '08:00'),
    at('2027-01-10', '16:00'),
    at('2027-01-10', '09:00'),
    at('2027-01-05', '09:00'),
    at('2027-01-30', '09:00', 'cancelada'),
  ]
  const { upcoming, others } = splitAppointments(list, '2027-01-10')

  // A de hoje continua sendo a próxima mesmo com a hora passada: quem decide é a pessoa.
  expect(upcoming.map((a) => `${a.date} ${a.time}`)).toEqual(['2027-01-10 09:00', '2027-01-10 16:00', '2027-01-20 08:00'])
  expect(others.map((a) => a.date)).toEqual(['2027-01-30', '2027-01-05'])
})

it('descreve o que mudou e dá nome à consulta', () => {
  expect(changes(at('2027-01-10', '09:00'), { ...at('2027-01-12', '09:00'), place: 'Clínica' })).toEqual([
    'Data: 10/01/2027 → 12/01/2027',
    'Local: vazio → Clínica',
  ])
  expect(appointmentTitle({ specialty: 'Neurologia', professional: 'Dra. Ana' })).toBe('Neurologia, Dra. Ana')
  expect(appointmentTitle({ specialty: null, professional: null })).toBe('Consulta')
})

it('escreve o dia como se fala', () => {
  expect(appointmentDay('2027-01-10', '2027-01-10')).toBe('hoje')
  expect(appointmentDay('2027-01-11', '2027-01-10')).toBe('amanhã')
  expect(appointmentDay('2027-01-15', '2027-01-10')).toBe('sexta-feira, 15 de janeiro')
  expect(appointmentDay('2027-01-05', '2026-12-30')).toBe("terça-feira, 5 de janeiro de 2027")
})

it('"desde a última consulta" conta a agenda e a marcação do dia, sem o futuro', () => {
  const notes = [{ day: '2027-01-02', tags: ['Consulta médica'] }]
  expect(lastConsultDay(notes, '2027-01-10', ['2027-01-08', '2027-02-01'])).toBe('2027-01-08')
  expect(lastConsultDay(notes, '2027-01-10')).toBe('2027-01-02')
  expect(lastConsultDay([], '2027-01-10')).toBeNull()
})

it('o PDF sai sem anotação só quando há consulta no período', () => {
  const list = [at('2027-01-05', '09:00', 'realizada'), at('2027-02-01', '09:00'), at('2027-01-06', '09:00', 'cancelada')]
  const report = (start?: string, end?: string) => reportAppointments(list, { start, end }, '2027-01-10')

  expect(report('2027-01-01', '2027-01-10')).toMatchObject({ any: true, held: [{ date: '2027-01-05' }], next: { date: '2027-02-01' } })
  // Fora do período só há a próxima marcada: não conta.
  expect(report('2027-01-07', '2027-01-10').any).toBe(false)
  expect(report().any).toBe(true)
  expect(reportAppointments([at('2027-01-05', '09:00', 'cancelada')], {}, '2027-01-10').any).toBe(false)
})
