/**
 * @jest-environment <rootDir>/test/jsdom-sao-paulo.js
 */
require('./dates-across-timezones.test')

it('roda mesmo em America/Sao_Paulo', () => {
  expect(new Date('2026-03-10T00:00:00Z').getTimezoneOffset()).toBe(180)
})

export {}
