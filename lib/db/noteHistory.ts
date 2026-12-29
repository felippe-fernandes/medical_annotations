import type { Prisma } from "@prisma/client";

const comparable = (value: unknown) => JSON.stringify(value === "" ? null : value);

/**
 * Atualiza a anotação e guarda como ela estava, na mesma transação. Gravação que não muda
 * o conteúdo não gera versão nem troca o autor.
 */
export async function updateKeepingVersion(
  tx: Prisma.TransactionClient,
  userId: string,
  where: Prisma.DailyNoteWhereUniqueInput & { id: string },
  data: Prisma.DailyNoteUncheckedUpdateInput
) {
  // Trava a linha: duas gravações juntas guardariam a mesma versão anterior e perderiam uma.
  await tx.$queryRaw`SELECT id FROM daily_notes WHERE id = ${where.id} FOR UPDATE`;
  const before = await tx.dailyNote.findUnique({ where: { id: where.id } });
  const changed =
    before !== null &&
    Object.entries(data).some(
      ([key, value]) => value !== undefined && comparable(value) !== comparable(before[key as keyof typeof before])
    );

  const note = await tx.dailyNote.update({ where, data: { ...data, ...(changed && { updatedById: userId }) } });

  if (changed) {
    const { data: day, horaDormiu, horaAcordou, humor, detalhesExtras, tags } = before;
    await tx.dailyNoteVersion.create({
      data: {
        dailyNoteId: where.id,
        data: day,
        horaDormiu,
        horaAcordou,
        humor,
        detalhesExtras,
        tags,
        authorId: before.updatedById ?? before.createdById ?? null,
        writtenAt: before.updatedAt,
        replacedById: userId,
      },
    });
  }
  return note;
}
