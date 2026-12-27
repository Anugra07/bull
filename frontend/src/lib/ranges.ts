import { GeoTIFF } from "geotiff";
type Slice = { offset: number; length: number };
// One cache per raster read. Keep metadata lookups inside the same timeout as tiles.
// Every consumer awaits the underlying request, including cancellations.
export function rangeSource(url: string, signal: AbortSignal) {
  const size = 65536;
  const cache = new Map<number, Promise<ArrayBuffer>>();
  let fileSize: number | null = null,
    requested = 0;
  async function read(start: number, end: number) {
    const response = await fetch(url, {
      signal,
      redirect: "error",
      cache: "no-store",
      headers: { Range: "bytes=" + start + "-" + end },
    });
    const range = response.headers
      .get("content-range")
      ?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
    if (
      response.status !== 206 ||
      !range ||
      +range[1] !== start ||
      +range[2] !== Math.min(end, +range[3] - 1) ||
      Number(response.headers.get("content-length")) !== +range[2] - start + 1
    ) {
      await response.body?.cancel();
      throw Error("Invalid raster range");
    }
    fileSize = +range[3];
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength !== +range[2] - start + 1)
      throw Error("Incomplete raster range");
    return bytes;
  }
  async function fetchSlice({ offset, length }: Slice) {
    signal.throwIfAborted();
    const first = Math.floor(offset / size),
      last = Math.ceil((offset + length) / size);
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > 16777216
    )
      throw Error("Invalid raster slice");
    // Plan all requests before starting them so a rejected budget leaves no orphan work.
    const gaps = [];
    for (let i = first; i < last;) {
      if (cache.has(i)) {
        i++;
        continue;
      }
      const begin = i++;
      while (i < last && !cache.has(i)) i++;
      requested += (i - begin) * size;
      gaps.push({ begin, end: i });
    }
    if (requested > 33554432) throw Error("Raster budget exceeded");
    for (const { begin, end } of gaps) {
      const block = read(begin * size, end * size - 1);
      for (let n = begin; n < end; n++)
        cache.set(
          n,
          block.then((data) =>
            data.slice((n - begin) * size, (n - begin + 1) * size),
          ),
        );
    }
    const parts = await Promise.all(
      Array.from({ length: last - first }, (_, n) => cache.get(first + n)!),
    );
    const joined = new Uint8Array(parts.reduce((s, p) => s + p.byteLength, 0));
    parts.forEach((p, i) => joined.set(new Uint8Array(p), i * size));
    return {
      offset,
      length,
      data: joined.buffer.slice(offset % size, (offset % size) + length),
    };
  }
  return {
    get fileSize() {
      return fileSize;
    },
    fetchSlice,
    fetch: (slices: Slice[]) =>
      Promise.all(slices.map(async (s) => (await fetchSlice(s)).data)),
    async close() {
      cache.clear();
    },
  };
}
export function rasterFile(url: string, signal: AbortSignal) {
  return GeoTIFF.fromSource(rangeSource(url, signal), {}, signal);
}
