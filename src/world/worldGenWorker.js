import { WorldGenerator } from './WorldGenerator.js';

let generator = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    generator = new WorldGenerator(msg.seed, msg.options);
    return;
  }
  if (msg.type === 'generate') {
    if (!generator) {
      generator = new WorldGenerator(msg.seed, msg.options);
    }
    const { cx, cz, reqId } = msg;
    const data = generator.generateChunkData(cx, cz);
    self.postMessage(
      { type: 'chunk', cx, cz, reqId, buffer: data.buffer },
      [data.buffer]
    );
  }
};
