"use client";

type Payload = { target: string; kind: "text"; text: string } | { target: string; kind: "image"; blob: Blob; name: string };
const targets = new Set(["character-count", "text-diff", "text-cleaner", "image-converter"]);
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("trendkit-tool-handoff", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("items");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("브라우저 저장 공간을 열지 못했어요. 파일로 저장한 뒤 다음 도구에서 열어주세요."));
  });
}
export async function sendToTool(payload: Payload) {
  if (!targets.has(payload.target)) throw new Error("이 도구로는 결과를 보낼 수 없어요.");
  if ((payload.kind === "image" && payload.blob.size > 10 * 1024 * 1024) || (payload.kind === "text" && payload.text.length > 100_000)) throw new Error("파일로 저장한 뒤 다음 도구에서 직접 열어주세요.");
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("items", "readwrite");
      tx.objectStore("items").put({ ...payload, expires: Date.now() + 5 * 60_000 }, "next");
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(new Error("결과를 보내지 못했어요. 파일로 저장해 주세요."));
    });
  } finally { db.close(); }
  location.assign("/tools/" + payload.target + "?from=tool");
}
export async function takeToolHandoff(target: string): Promise<Payload | null> {
  if (!new URLSearchParams(location.search).has("from")) return null;
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("items", "readwrite"), store = tx.objectStore("items"), request = store.get("next");
      let result: Payload | null = null;
      request.onsuccess = () => {
        const item = request.result;
        if (item?.target === target && item.expires > Date.now()) { result = item; store.delete("next"); }
        else if (item?.expires <= Date.now()) store.delete("next");
      };
      tx.oncomplete = () => resolve(result); tx.onerror = () => reject(new Error("받아온 결과를 읽지 못했어요."));
    });
  } finally { db.close(); }
}
