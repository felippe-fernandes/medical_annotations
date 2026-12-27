/**
 * @jest-environment node
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const api = join(root, 'app', 'api')

const routes = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return routes(path)
    return entry.name === 'route.ts' ? [path] : []
  })

describe('cobertura de isolamento entre usuários', () => {
  const spec = readFileSync(join(root, 'smoke', 'isolation.spec.ts'), 'utf8')

  it.each(routes(api))('%s tem todos os métodos atacados no teste de isolamento', (file) => {
    const route = '/api/' + relative(api, join(file, '..')).split(sep).join('/')
    const methods = [...readFileSync(file, 'utf8').matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g)]
      .map((match) => match[1].toLowerCase())

    expect(methods.length).toBeGreaterThan(0)
    const missing = methods.filter((method) => !spec.includes(`route: "${route}", method: "${method}"`))
    expect(missing).toEqual([])
  })
})
