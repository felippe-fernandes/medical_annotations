import { signature } from "@/lib/db/authors";
import { ehDaPessoa } from "@/lib/db/scope";
import type { RecordEntry, RecordKey } from "@/lib/records";

export const recordSelect = {
  id: true,
  type: true,
  value: true,
  value2: true,
  text: true,
  day: true,
  time: true,
  authorId: true,
} as const;

interface Row {
  id: string;
  type: string;
  value: number | null;
  value2: number | null;
  text: string | null;
  day: string;
  time: string;
  authorId: string;
}

/** Cada pessoa apaga o que ela mesma registrou; o administrador apaga qualquer um. */
export const toEntries = (
  rows: Row[],
  viewer: { id: string; podeAnotar: boolean; admin: boolean },
  names: Map<string, string>
): RecordEntry[] =>
  rows.map(({ authorId, type, ...row }) => ({
    ...row,
    type: type as RecordKey,
    by: signature(viewer.id, authorId, names) ?? null,
    author: names.get(authorId) ?? null,
    podeApagar: viewer.admin || (viewer.podeAnotar && ehDaPessoa(viewer.id, { userId: authorId })),
  }));
