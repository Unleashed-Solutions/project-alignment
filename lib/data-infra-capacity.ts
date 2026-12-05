import { prisma } from "@/lib/prisma";

export async function getUsedDataCapacityTb(clientId: string, siteId?: string | null): Promise<number | null> {
  const where = siteId ? { clientId, siteId } : { clientId };
  const assets = await prisma.dataInfraAsset.findMany({
    where: { ...where, usedTb: { not: null } },
    select: { usedTb: true, currentQuantity: true },
  });

  if (assets.length === 0) return null;
  return assets.reduce((sum, asset) => sum + (asset.usedTb ?? 0) * (asset.currentQuantity && asset.currentQuantity > 0 ? asset.currentQuantity : 1), 0);
}
