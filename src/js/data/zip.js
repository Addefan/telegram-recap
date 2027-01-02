// Read only the ZIP directory, result.json and the requested media entries.
// The importer translates archive failures at the file boundary.
export class ZipError extends Error {}
export const MiB = 1024 * 1024;

function check(condition, reason = "damaged") {
  if (!condition) throw new ZipError(reason);
}

const u16 = (v, i) => v.getUint16(i, true);
const u32 = (v, i) => v.getUint32(i, true);

function u64(v, i) {
  const n = u32(v, i) + 4294967296 * u32(v, i + 4);
  check(Number.isSafeInteger(n));
  return n;
}

async function part(file, at, size) {
  check(at >= 0 && at + size <= file.size);
  const bytes = await file.slice(at, at + size).arrayBuffer();
  check(bytes.byteLength === size);
  return new DataView(bytes);
}

export function archivePath(name) {
  if (typeof name !== "string" || name.length > 4096) return "";
  name = name.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
  if (/^(?:\/|\w:)|(?:^|\/)\.\.(?:\/|$)|\0/.test(name)) return "";
  return name;
}

export async function catalog(file) {
  const start = Math.max(0, file.size - 65557);
  const tail = await part(file, start, file.size - start);
  let p = tail.byteLength - 22;
  while (
    p >= 0 &&
    (u32(tail, p) !== 0x06054b50 || p + 22 + u16(tail, p + 20) !== tail.byteLength)
  ) {
    p--;
  }
  check(p >= 0);
  check(!u16(tail, p + 4) && !u16(tail, p + 6) && u16(tail, p + 8) === u16(tail, p + 10), "split");
  let count = u16(tail, p + 10);
  let size = u32(tail, p + 12);
  let offset = u32(tail, p + 16);
  const endRecord = start + p;
  // 0xffff can be a real count. If the directory ends at the classic end record,
  // there is no intervening ZIP64 locator to read.
  if (
    size === 0xffffffff ||
    offset === 0xffffffff ||
    (count === 65535 && offset + size !== endRecord)
  ) {
    const locator = await part(file, endRecord - 20, 20);
    check(u32(locator, 0) === 0x07064b50 && !u32(locator, 4) && u32(locator, 16) === 1, "split");
    const large = await part(file, u64(locator, 8), 56);
    check(u32(large, 0) === 0x06064b50 && !u32(large, 16) && !u32(large, 20), "split");
    count = u64(large, 32);
    check(u64(large, 24) === count, "split");
    size = u64(large, 40);
    offset = u64(large, 48);
  }
  check(size <= 32 * MiB && count <= 200000, "tooMany");
  check(offset + size <= endRecord && size >= 46 * count);
  const dir = await part(file, offset, size);
  const decoder = new TextDecoder();
  const entries = new Map();
  const matches = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    check(at + 46 <= size && u32(dir, at) === 0x02014b50);
    const len = u16(dir, at + 28);
    const extra = at + 46 + len;
    const end = extra + u16(dir, at + 30);
    const next = end + u16(dir, at + 32);
    check(next <= size && u16(dir, at + 34) === 0, "split");
    const name = archivePath(decoder.decode(new Uint8Array(dir.buffer, at + 46, len)));
    let uncompressed = u32(dir, at + 24);
    let packed = u32(dir, at + 20);
    let local = u32(dir, at + 42);
    if ([uncompressed, packed, local].includes(0xffffffff)) {
      // ZIP64 stores only fields with a placeholder in the directory.
      let k = extra;
      while (k + 4 <= end && u16(dir, k) !== 1) k += 4 + u16(dir, k + 2);
      check(k + 4 <= end && u16(dir, k) === 1);
      const limit = k + 4 + u16(dir, k + 2);
      check(limit <= end);
      k += 4;
      const field = (n) => {
        if (n !== 0xffffffff) return n;
        check(k + 8 <= limit);
        k += 8;
        return u64(dir, k - 8);
      };
      uncompressed = field(uncompressed);
      packed = field(packed);
      local = field(local);
    }
    if (name && !name.startsWith("__MACOSX/") && !name.endsWith("/")) {
      const item = {
        local,
        packed,
        uncompressed,
        method: u16(dir, at + 10),
        flags: u16(dir, at + 8),
        crc: u32(dir, at + 16),
      };
      entries.set(name, item);
      if (/(^|\/)result\.json$/i.test(name)) matches.push(name);
    }
    at = next;
  }
  check(matches.length, "missing");
  check(matches.length === 1, "multiple");
  const name = matches[0];
  return {
    file,
    entries,
    offset,
    json: entries.get(name),
    folder: name.slice(0, name.lastIndexOf("/") + 1),
  };
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n;
});

export async function unpack(zip, item, max) {
  const { packed, uncompressed, method, local } = item;
  check(!(item.flags & 1), "password");
  check(uncompressed <= max && packed <= max + MiB, "tooLarge");
  check(method === 0 || method === 8, "unsupported");
  const head = await part(zip.file, local, 30);
  check(u32(head, 0) === 0x04034b50 && u16(head, 8) === method && !(u16(head, 6) & 1));
  const at = local + 30 + u16(head, 26) + u16(head, 28);
  check(at + packed <= zip.offset && (method !== 0 || packed === uncompressed));
  const blob = zip.file.slice(at, at + packed);
  let bytes;
  if (method === 0) {
    bytes = new Uint8Array(await blob.arrayBuffer());
  } else {
    let inflate;
    try {
      inflate = new DecompressionStream("deflate-raw");
    } catch {
      throw new ZipError("unsupported");
    }
    const reader = blob.stream().pipeThrough(inflate).getReader();
    bytes = new Uint8Array(uncompressed);
    let written = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        // Never trust a ZIP entry's declared size as the actual limit.
        check(value.byteLength <= bytes.length - written);
        bytes.set(value, written);
        written += value.byteLength;
      }
      check(written === bytes.length);
    } catch {
      await reader.cancel().catch(() => {});
      throw new ZipError("damaged");
    } finally {
      reader.releaseLock();
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  check(~crc >>> 0 === item.crc);
  return bytes;
}
