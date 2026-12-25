// Encoder QR ISO/IEC 18004 murni TypeScript: versi 1–15, mode byte UTF-8,
// Reed-Solomon (L/M/Q/H), format/version bits, dan pemilihan mask 0–7.
// Dipakai di browser (pratinjau, ekspor) dan server (validasi payload).

export type EccLevel = "L" | "M" | "Q" | "H";

export interface QrData {
  version: number;
  size: number;
  ecLevel: EccLevel;
  mask: number;
  modules: Uint8Array[];
  byteLength: number;
}

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let gen = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(gen.length + 1);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], GF_EXP[i]);
    }
    gen = next;
  }
  return gen;
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(data.length + ecCount);
  rem.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const factor = rem[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) rem[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return rem.slice(data.length);
}

// [ecPerBlock, g1Count, g1DataCodewords, g2Count, g2DataCodewords]
type RsRow = [number, number, number, number, number];

const RS_TABLE: Record<EccLevel, (RsRow | null)[]> = {
  L: [
    null,
    [7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0],
    [20, 1, 80, 0, 0], [26, 1, 108, 0, 0], [18, 2, 68, 0, 0],
    [20, 2, 78, 0, 0], [24, 2, 97, 0, 0], [30, 2, 116, 0, 0],
    [18, 2, 68, 2, 69], [20, 4, 81, 0, 0], [24, 2, 92, 2, 93],
    [26, 4, 107, 0, 0], [30, 3, 115, 1, 116], [22, 5, 87, 1, 88],
  ],
  M: [
    null,
    [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44], [30, 1, 50, 4, 51], [22, 6, 36, 2, 37],
    [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42],
  ],
  Q: [
    null,
    [13, 1, 13, 0, 0], [22, 1, 22, 0, 0], [18, 2, 17, 0, 0],
    [26, 2, 24, 0, 0], [18, 2, 15, 2, 16], [24, 4, 19, 0, 0],
    [18, 2, 14, 4, 15], [22, 4, 18, 2, 19], [20, 4, 16, 4, 17],
    [24, 6, 19, 2, 20], [28, 4, 22, 4, 23], [26, 4, 20, 6, 21],
    [24, 8, 20, 4, 21], [20, 11, 16, 5, 17], [30, 5, 24, 7, 25],
  ],
  H: [
    null,
    [17, 1, 9, 0, 0], [28, 1, 16, 0, 0], [22, 2, 13, 0, 0],
    [16, 4, 9, 0, 0], [22, 2, 11, 2, 12], [28, 4, 15, 0, 0],
    [26, 4, 13, 1, 14], [26, 4, 14, 2, 15], [24, 4, 12, 4, 13],
    [28, 6, 15, 2, 16], [24, 3, 12, 8, 13], [28, 7, 14, 4, 15],
    [22, 12, 11, 4, 12], [24, 11, 12, 5, 13], [24, 11, 12, 7, 13],
  ],
};

const ALIGN_POS: (number[] | null)[] = [
  null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
  [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
];

const EC_FORMAT_BITS: Record<EccLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };

function bitLength(n: number): number {
  let len = 0;
  let v = n;
  while (v > 0) {
    v >>>= 1;
    len++;
  }
  return len;
}

function getBchFormatBits(ecLevel: EccLevel, mask: number): number {
  const data = (EC_FORMAT_BITS[ecLevel] << 3) | mask;
  let rem = data << 10;
  while (bitLength(rem) >= 11) rem ^= 0x537 << (bitLength(rem) - 11);
  return ((data << 10) | rem) ^ 0x5412;
}

function getGolayVersionBits(version: number): number {
  let rem = version << 12;
  while (bitLength(rem) >= 13) rem ^= 0x1f25 << (bitLength(rem) - 13);
  return (version << 12) | rem;
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function calculatePenalty(mat: Uint8Array[], size: number): number {
  let penalty = 0;
  // Aturan 1: deret 5+ modul sama pada baris/kolom
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (mat[r][c] === mat[r][c - 1]) run++;
      else {
        if (run >= 5) penalty += run - 2;
        run = 1;
      }
    }
    if (run >= 5) penalty += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (mat[r][c] === mat[r - 1][c]) run++;
      else {
        if (run >= 5) penalty += run - 2;
        run = 1;
      }
    }
    if (run >= 5) penalty += run - 2;
  }
  // Aturan 2: blok 2x2 dengan warna sama
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) penalty += 3;
    }
  }
  // Aturan 3: pola mirip finder 1:1:3:1:1
  const pA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const pB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      let mA = true;
      let mB = true;
      for (let k = 0; k < 11; k++) {
        if (mat[r][c + k] !== pA[k]) mA = false;
        if (mat[r][c + k] !== pB[k]) mB = false;
      }
      if (mA || mB) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      let mA = true;
      let mB = true;
      for (let k = 0; k < 11; k++) {
        if (mat[r + k][c] !== pA[k]) mA = false;
        if (mat[r + k][c] !== pB[k]) mB = false;
      }
      if (mA || mB) penalty += 40;
    }
  }
  // Aturan 4: rasio gelap/terang
  let dark = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += mat[r][c];
  const pct = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return penalty;
}

export function encodeQrCode(text: string, ecLevel: EccLevel = "M"): QrData {
  const utf8 = new TextEncoder().encode(text || " ");

  let version = 0;
  for (let v = 1; v <= 15; v++) {
    const row = RS_TABLE[ecLevel][v];
    if (!row) continue;
    const [, g1c, g1d, g2c, g2d] = row;
    const dataCap = g1c * g1d + g2c * g2d;
    const countBits = v <= 9 ? 8 : 16;
    if (4 + countBits + utf8.length * 8 <= dataCap * 8) {
      version = v;
      break;
    }
  }
  if (version === 0) {
    throw new Error(
      `Data terlalu panjang (${utf8.length} byte) untuk ECC-${ecLevel}. Kurangi isi atau turunkan ECC.`,
    );
  }

  const [ecPerBlock, g1c, g1d, g2c, g2d] = RS_TABLE[ecLevel][version]!;
  const dataCap = g1c * g1d + g2c * g2d;
  const countBits = version <= 9 ? 8 : 16;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(utf8.length, countBits);
  for (let i = 0; i < utf8.length; i++) pushBits(utf8[i], 8);
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataBytes.push(b);
  }
  let padToggle = true;
  while (dataBytes.length < dataCap) {
    dataBytes.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < g1c + g2c; i++) {
    const len = i < g1c ? g1d : g2d;
    const blk = new Uint8Array(dataBytes.slice(offset, offset + len));
    offset += len;
    dataBlocks.push(blk);
    ecBlocks.push(rsComputeEc(blk, ecPerBlock));
  }

  const finalBytes: number[] = [];
  const maxDataLen = Math.max(g1d, g2d);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of ecBlocks) finalBytes.push(blk[i]);
  }

  const finalBits: number[] = [];
  for (const byte of finalBytes) for (let j = 7; j >= 0; j--) finalBits.push((byte >>> j) & 1);

  const size = 17 + 4 * version;
  const baseModules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r: number, c: number, val: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      baseModules[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onRing = inOuter && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, onRing || inCore ? 1 : 0);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    if (!isFunc[6][i]) setFunc(6, i, bit);
    if (!isFunc[i][6]) setFunc(i, 6, bit);
  }

  const centers = ALIGN_POS[version] ?? [];
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      const cr = centers[i];
      const cc = centers[j];
      const hitsTopLeft = i === 0 && j === 0;
      const hitsTopRight = i === 0 && j === centers.length - 1;
      const hitsBottomLeft = i === centers.length - 1 && j === 0;
      if (hitsTopLeft || hitsTopRight || hitsBottomLeft) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(cr + dr, cc + dc, isDark ? 1 : 0);
        }
      }
    }
  }

  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, 0);
  for (let i = 0; i < 7; i++) setFunc(size - 7 + i, 8, 0);
  setFunc(size - 8, 8, 1);

  if (version >= 7) {
    const vBits = getGolayVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        if (!isFunc[r][c] && bitIdx < finalBits.length) baseModules[r][c] = finalBits[bitIdx++];
      }
    }
  }

  const applyFormat = (mat: Uint8Array[], mask: number) => {
    const fmt = getBchFormatBits(ecLevel, mask);
    for (let i = 0; i <= 5; i++) mat[i][8] = (fmt >>> i) & 1;
    mat[7][8] = (fmt >>> 6) & 1;
    mat[8][8] = (fmt >>> 7) & 1;
    mat[8][7] = (fmt >>> 8) & 1;
    for (let i = 9; i <= 14; i++) mat[8][14 - i] = (fmt >>> i) & 1;
    for (let i = 0; i <= 7; i++) mat[8][size - 1 - i] = (fmt >>> i) & 1;
    for (let i = 8; i <= 14; i++) mat[size - 15 + i][8] = (fmt >>> i) & 1;
    mat[size - 8][8] = 1;
  };

  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix: Uint8Array[] = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const trial = baseModules.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && maskCondition(mask, r, c)) trial[r][c] ^= 1;
      }
    }
    applyFormat(trial, mask);
    const p = calculatePenalty(trial, size);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMask = mask;
      bestMatrix = trial;
    }
  }

  return {
    version,
    size,
    ecLevel,
    mask: bestMask,
    modules: bestMatrix,
    byteLength: utf8.length,
  };
}
