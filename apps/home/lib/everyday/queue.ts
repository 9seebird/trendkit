export const queueOperations = ["create", "status", "operator", "join", "cancel", "call", "recall", "admit", "skip", "open", "close", "restart"] as const;
export type QueueOperation = typeof queueOperations[number];
export const queueCode = /^[0-9a-f]{20}$/;
export const queueSecret = /^[0-9a-f]{64}$/;

export type QueueRoom = { code: string; name: string };
export type QueueStatus = QueueRoom & {
  open: boolean; session: number; revision: number; callSerial: number; waiting: number; called: number | null; next: number | null;
  ticket: { number: number; status: "waiting" | "called" | "admitted" | "cancelled" | "skipped"; ahead: number } | null;
};

export function queueToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
