// تولید آیکون PNG محلی برای پلتفرم‌های developer (بدون ابزار خارجی).
import zlib from 'node:zlib';

const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}

export function platformIcon(size, rgb = [124, 92, 252]) {
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= size || y >= size) return; const i = (y * size + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const r = Math.max(2, Math.round(size * 0.2));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const cx = Math.min(x, size - 1 - x), cy = Math.min(y, size - 1 - y);
    if (!(cx < r && cy < r && Math.hypot(r - cx, r - cy) > r)) set(x, y, rgb);
  }
  const white = [255, 255, 255];
  const bar = Math.max(2, Math.round(size * 0.1)), top = Math.round(size * 0.26), bottom = Math.round(size * 0.74);
  for (let y = top; y <= bottom; y++) for (let x = Math.round(size * 0.3); x < Math.round(size * 0.3) + bar; x++) set(x, y, white);
  const cx = Math.round(size * 0.46), cy = Math.round(size * 0.38), ro = Math.round(size * 0.16), ri = Math.round(size * 0.07);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= ro && d >= ri && x >= Math.round(size * 0.3)) set(x, y, white);
  }
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
