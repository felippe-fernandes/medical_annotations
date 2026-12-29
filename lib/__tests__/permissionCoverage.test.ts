/**
 * @jest-environment node
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })

// Comparar o dono à mão, ou filtrar paciente por userId direto, escapa dos níveis de acesso.
const shortcuts = [/\.userId\s*[!=]==/, /patient\.\w+\(\{\s*where:\s*\{\s*userId/]

const files = [...sources(join(root, 'app')), ...sources(join(root, 'lib'))]
  .map((file) => relative(root, file))
  .filter((file) => file !== join('lib', 'db', 'scope.ts'))

it('a permissão sobre paciente só é decidida em lib/db/scope.ts', () => {
  const found = files.filter((file) => shortcuts.some((shortcut) => shortcut.test(readFileSync(file, 'utf8'))))
  expect(found).toEqual([])
})
