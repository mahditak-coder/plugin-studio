// تولید آیکون PNG محلی (بدون اینترنت و بدون ابزار خارجی) با zlib داخلی Node.
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

// آیکون: مربع بنفش برند با حرف P سفید و براکت کوچک.
export function iconPng(size) {
  const px = Buffer.alloc(size * size * 4);
  const brand = [124, 92, 252];
  const set = (x, y, rgb, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; px[i + 3] = a;
  };
  const r = Math.max(2, Math.round(size * 0.18));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.min(x, size - 1 - x), cy = Math.min(y, size - 1 - y);
      const corner = cx < r && cy < r ? Math.hypot(r - cx, r - cy) > r : false;
      if (!corner) set(x, y, brand);
    }
  }
  const white = [255, 255, 255];
  const x0 = Math.round(size * 0.34), x1 = Math.round(size * 0.44);
  for (let y = Math.round(size * 0.22); y <= Math.round(size * 0.78); y++) {
    for (let x = x0; x <= x1; x++) set(x, y, white);
  }
  const cx = Math.round(size * 0.5), cy = Math.round(size * 0.36), ro = Math.round(size * 0.17), ri = Math.round(size * 0.08);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= ro && d >= ri && x >= x0) set(x, y, white);
    }
  }
  // براکت کوچک سمت راست پایین
  const bx = Math.round(size * 0.66), by = Math.round(size * 0.6), s = Math.max(2, Math.round(size * 0.18)), w = Math.max(1, Math.round(size * 0.06));
  for (let i = 0; i < s; i++) { set(bx, by + i, white); set(bx + i, by + s, white); }
  for (let i = 0; i < s; i++) set(bx + s + w, by + i, white);

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export const ICON_SIZES = [16, 48, 128];
