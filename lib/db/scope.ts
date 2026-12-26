/**
 * Filtros de "registro ativo e deste usuário". Excluir só marca deletedAt no próprio
 * registro; os filhos ficam escondidos porque o filtro também olha os pais. Assim,
 * restaurar devolve exatamente o que existia antes.
 */
export const ownedPatient = (userId: string) => ({ userId, deletedAt: null });

export const ownedNote = (userId: string) => ({ deletedAt: null, patient: ownedPatient(userId) });

export const ownedHourlyNote = (userId: string) => ({ deletedAt: null, dailyNote: ownedNote(userId) });
