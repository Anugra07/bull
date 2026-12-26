// Limit bytes while streaming, even when the client omits Content-Length.
export const maxBytes = 65000;
export async function readBody(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

// Share only concurrent, identical raster reads. Never cache completed parcels.
export function workerPool(limit: number) {
  const active = new Map<string, Promise<unknown>>();
  return function run(key: string, job: () => Promise<unknown>) {
    const existing = active.get(key);
    if (existing) return existing;
    if (active.size >= limit) return null;
    const result = Promise.resolve()
      .then(job)
      .finally(() => active.delete(key));
    active.set(key, result);
    return result;
  };
}
