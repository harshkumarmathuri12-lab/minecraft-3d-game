import { BIOME } from '../core/Constants.js';

export class BiomeGenerator {
  constructor(noise, options = {}) {
    this.noise = noise;
    this.mountainScale = options.mountains ?? 1.0;
    this.biomeScale = options.biomeScale ?? 0.0045;
  }

  sample(wx, wz) {
    const temp = this.noise.fbm2D(wx * this.biomeScale, wz * this.biomeScale, 3, 0.5, 2.0, 11);
    const moisture = this.noise.fbm2D(wx * this.biomeScale + 500, wz * this.biomeScale - 300, 3, 0.5, 2.0, 47);
    const cont = this.noise.fbm2D(wx * 0.0032, wz * 0.0032, 3, 0.5, 2.0, 91);

    let biome = BIOME.PLAINS;
    if (cont > 0.36 * (1.2 - this.mountainScale * 0.25)) {
      biome = BIOME.MOUNTAINS;
    } else if (temp < -0.26) {
      biome = BIOME.SNOW;
    } else if (temp > 0.28 && moisture < -0.02) {
      biome = BIOME.DESERT;
    } else if (moisture > 0.1) {
      biome = BIOME.FOREST;
    }

    return { biome, temp, moisture, cont };
  }
}
