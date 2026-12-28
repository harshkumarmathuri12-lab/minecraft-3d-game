// Deterministic PRNG & fast value/gradient noise for procedural terrain generation

export function hashSeedString(seedStr) {
  const s = String(seedStr ?? 'terraforge').trim() || 'terraforge';
  if (/^-?\d+$/.test(s)) {
    return (parseInt(s, 10) | 0) >>> 0;
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class Noise {
  constructor(seed = 12345) {
    this.seed = seed >>> 0;
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    const rand = mulberry32(this.seed);
    for (let i = 255; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
    }
  }

  hash2(ix, iz, salt = 0) {
    const p = this.perm;
    const h = p[(p[(ix & 255)] + (iz & 255) + salt) & 255];
    return h / 255;
  }

  hash3(ix, iy, iz, salt = 0) {
    const p = this.perm;
    const h = p[(p[(p[ix & 255] + (iy & 255)) & 255] + (iz & 255) + salt) & 255];
    return h / 255;
  }

  // Smooth 2D value noise returning [-1, 1]
  noise2D(x, z, salt = 0) {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const xf = x - xi;
    const zf = z - zi;
    const u = fade(xf);
    const v = fade(zf);

    const aa = this.hash2(xi, zi, salt);
    const ba = this.hash2(xi + 1, zi, salt);
    const ab = this.hash2(xi, zi + 1, salt);
    const bb = this.hash2(xi + 1, zi + 1, salt);

    const x1 = lerp(aa, ba, u);
    const x2 = lerp(ab, bb, u);
    return lerp(x1, x2, v) * 2 - 1;
  }

  // Smooth 3D value noise returning [-1, 1]
  noise3D(x, y, z, salt = 0) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const xf = x - xi;
    const yf = y - yi;
    const zf = z - zi;
    const u = fade(xf);
    const v = fade(yf);
    const w = fade(zf);

    const aaa = this.hash3(xi, yi, zi, salt);
    const baa = this.hash3(xi + 1, yi, zi, salt);
    const aba = this.hash3(xi, yi + 1, zi, salt);
    const bba = this.hash3(xi + 1, yi + 1, zi, salt);
    const aab = this.hash3(xi, yi, zi + 1, salt);
    const bab = this.hash3(xi + 1, yi, zi + 1, salt);
    const abb = this.hash3(xi, yi + 1, zi + 1, salt);
    const bbb = this.hash3(xi + 1, yi + 1, zi + 1, salt);

    const x1 = lerp(aaa, baa, u);
    const x2 = lerp(aba, bba, u);
    const y1 = lerp(x1, x2, v);

    const x3 = lerp(aab, bab, u);
    const x4 = lerp(abb, bbb, u);
    const y2 = lerp(x3, x4, v);

    return lerp(y1, y2, w) * 2 - 1;
  }

  fbm2D(x, z, octaves = 4, persistence = 0.5, lacunarity = 2.0, salt = 0) {
    let total = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise2D(x * frequency, z * frequency, salt + i * 31) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }
    return total / maxValue;
  }

  ridged2D(x, z, octaves = 3, salt = 0) {
    let total = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1 - Math.abs(this.noise2D(x * frequency, z * frequency, salt + i * 17));
      total += n * n * amplitude;
      maxValue += amplitude;
      amplitude *= 0.5;
      frequency *= 2.05;
    }
    return total / maxValue;
  }
}
