/** Vale para senha nova: cadastro e troca. Entrar não confere tamanho, então senha antiga continua valendo. */
export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_HINT = `Pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
export const PASSWORD_TOO_SHORT = `Senha curta demais. Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
