import type { Tx } from './db';

export type Shot = { id: string; name: string; role: string; imageId: string | null; ratio: number };

/** The people and photos for About us, each with its own shape so nobody is cut out of a picture. */
export async function aboutShots(tx: Tx): Promise<Shot[]> {
  const people = await tx.person.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] });
  const sizes = new Map((await tx.asset.findMany({ where: { id: { in: people.flatMap((p) => p.imageId ?? []) } }, select: { id: true, width: true, height: true } })).map((a) => [a.id, a.width / a.height]));
  return people.map(({ id, name, role, imageId }) => ({ id, name, role, imageId, ratio: (imageId && sizes.get(imageId)) || 1 }));
}
