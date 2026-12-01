export type Warranty = {
  id: string;
  name: string;
  purchased: string;
  expires: string;
  store: string;
  memo: string;
  receipt?: string;
};
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("trendkit-warranties", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("items", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("이 브라우저에서 저장소를 열지 못했어요."));
  });
}
export async function warranties(): Promise<Warranty[]> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("items", "readonly");
      const r = tx.objectStore("items").getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } finally {
    db.close();
  }
}
export async function saveWarranties(items: Warranty[]) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("items", "readwrite");
      const store = tx.objectStore("items");
      let problem: Error | undefined;
      const existing = store.getAll();
      existing.onsuccess = () => {
        const combined = new Map<string, Warranty>(
          (existing.result as Warranty[]).map((item) => [item.id, item]),
        );
        for (const item of items) combined.set(item.id, item);
        if (
          combined.size > 500 ||
          new Blob([JSON.stringify([...combined.values()])]).size >
            30 * 1024 * 1024
        ) {
          problem = new Error(
            "최대 500개·영수증 포함 30MB까지 보관할 수 있어요. 백업 후 오래된 기록을 정리하세요.",
          );
          tx.abort();
          return;
        }
        for (const item of items) store.put(item);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new Error(
            "저장 공간이 부족하거나 저장할 수 없어요. 백업 후 다시 시도하세요.",
          ),
        );
      tx.onabort = () => reject(problem || new Error("저장이 취소됐어요."));
    });
  } finally {
    db.close();
  }
}
export async function removeWarranty(id: string) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("items", "readwrite");
      tx.objectStore("items").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
