/**
 * @jest-environment node
 *
 * Contraste WCAG dos tokens de cor em app/globals.css. Texto: 4,5:1. Borda de campo e anel de
 * foco: 3:1. Vale para o tema claro e para o escuro.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8')

/** Os tokens do bloco que começa com este seletor. */
const block = (selector: string) => {
  const found = css.match(new RegExp(`(?:^|\\n)\\s*${selector.replace(/[[\]()]/g, '\\$&')} \\{([^}]*)\\}`))
  if (!found) throw new Error(`bloco não encontrado: ${selector}`)
  return Object.fromEntries([...found[1].matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, hex]) => [name, hex]))
}

const light = block(':root')
const dark = block(':root[data-theme="dark"]')

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const SURFACES = ['background', 'card', 'muted']

const TEXT: [string, string][] = [
  ...SURFACES.flatMap((surface): [string, string][] => [
    ['foreground', surface],
    ['muted-foreground', surface],
    ['primary', surface],
    ['success', surface],
    ['warning', surface],
    ['destructive', surface],
  ]),
  ['foreground', 'secondary'],
  ['foreground', 'accent'],
  ['foreground', 'primary-soft'],
  ['primary', 'primary-soft'],
  ['success', 'success-soft'],
  ['warning', 'warning-soft'],
  ['destructive', 'destructive-soft'],
  ['foreground', 'destructive-soft'],
  ['primary-foreground', 'primary'],
  ['destructive-foreground', 'destructive'],
  ['muted-foreground', 'secondary'],
  ['muted-foreground', 'primary-soft'],
]

it('o escuro pelo sistema e o escolhido à mão usam as mesmas cores', () => {
  expect(block(':root:not([data-theme="light"])')).toEqual(dark)
  expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
})

describe.each([['claro', light], ['escuro', dark]])('contraste no tema %s', (_, tokens) => {
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(tokens[a]), luminance(tokens[b])].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  it.each(TEXT)('texto %s sobre %s passa em AA', (text, surface) => {
    expect(ratio(text, surface)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(SURFACES.flatMap((s) => [['input', s], ['ring', s]]))('contorno %s sobre %s tem 3:1', (line, surface) => {
    expect(ratio(line, surface)).toBeGreaterThanOrEqual(3)
  })
})
