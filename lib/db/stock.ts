/** A entrada que vale é a mais recente; as anteriores ficam como histórico. */
export const latestStock = { orderBy: [{ at: "desc" as const }, { id: "desc" as const }], take: 1 };
