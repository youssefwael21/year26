import { del, get, set } from "idb-keyval";

/**
 * Store image blobs in IndexedDB so screenshots persist and don't hit localStorage limits.
 */
export async function saveTradeImage(id: string, blob: Blob) {
  await set(`trade-img:${id}`, blob);
}

export async function getTradeImage(id: string): Promise<Blob | undefined> {
  return await get(`trade-img:${id}`);
}

export async function deleteTradeImage(id: string) {
  await del(`trade-img:${id}`);
}
