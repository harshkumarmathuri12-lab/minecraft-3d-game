import { Noise, hashSeedString } from '../utils/Noise.js';
import { BiomeGenerator } from './BiomeGenerator.js';
import { TerrainGenerator } from './TerrainGenerator.js';

export class WorldGenerator {
  constructor(seedInput = 'terraforge', options = {}) {
    this.seedString = String(seedInput ?? 'terraforge');
    this.seed = hashSeedString(this.seedString);
    this.options = { ...options };
    this.noise = new Noise(this.seed);
    this.biomeGen = new BiomeGenerator(this.noise, this.options);
    this.terrainGen = new TerrainGenerator(this.noise, this.biomeGen, this.options);
  }

  getBiome(wx, wz) {
    return this.biomeGen.sample(wx, wz).biome;
  }

  getSurfaceHeight(wx, wz) {
    return this.terrainGen.getHeightAt(wx, wz);
  }

  generateChunkData(cx, cz) {
    return this.terrainGen.generateChunk(cx, cz);
  }
}
