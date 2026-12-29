/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// A mesma biblioteca de padrões de rota que o Next usa.
const { pathToRegexp } = require('next/dist/compiled/path-to-regexp')

const config = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'))
const [redirect] = config.redirects
const source: RegExp = pathToRegexp(redirect.source)
const host = new RegExp(`^${redirect.has[0].value}$`)

describe('redirect do domínio antigo', () => {
  it('é permanente e vai para o domínio novo', () => {
    expect(config.redirects).toHaveLength(1)
    expect(redirect.permanent).toBe(true)
    expect(redirect.destination).toBe('https://medical-notes.felippefernandes.com/:path*')
  })

  it.each(['/', '/login', '/patients/abc/notes/def/edit', '/api/export', '/manifest.json', '/sw.js.map'])(
    'redireciona %s',
    (path) => {
      expect(source.test(path)).toBe(true)
    }
  )

  it('não redireciona o service worker, para ele conseguir se desinstalar', () => {
    expect(source.test('/sw.js')).toBe(false)
  })

  it('vale só para o host de produção antigo', () => {
    expect(host.test('medical-annotations.vercel.app')).toBe(true)
    for (const other of [
      'medical-annotations-git-develop-felippe.vercel.app',
      'medical-annotations-abc123.vercel.app',
      'medical-notes.felippefernandes.com',
      'localhost',
    ]) {
      expect(host.test(other)).toBe(false)
    }
  })
})
