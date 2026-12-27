// jsdom no fuso do usuário. O fuso precisa ser definido fora do sandbox do Jest,
// por isso é um ambiente e não uma linha dentro do teste.
const { TestEnvironment } = require('jest-environment-jsdom')

module.exports = class SaoPauloEnvironment extends TestEnvironment {
  constructor(config, context) {
    const previous = process.env.TZ
    process.env.TZ = 'America/Sao_Paulo'
    super(config, context)
    this.previousTimeZone = previous
  }

  async teardown() {
    if (this.previousTimeZone === undefined) delete process.env.TZ
    else process.env.TZ = this.previousTimeZone
    await super.teardown()
  }
}
