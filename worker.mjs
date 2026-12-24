import { engine, assessmentPacket } from './engine.mjs';

let evaluator;
self.onmessage = async ({data}) => {
  const { id } = data;
  try {
    if (data.type === 'init') {
      const start = performance.now();
      evaluator = await engine(await (await fetch('evaluator.wasm')).arrayBuffer());
      evaluator.write(new Uint8Array(data.key));
      if (evaluator.api.evaluator_start() !== 1) throw new Error('Primus rejected evaluation key');
      self.postMessage({
        id,
        workerMs: performance.now() - start,
        exports: Object.keys(evaluator.api),
        wasmMemory: evaluator.api.memory.buffer.byteLength,
      });
      return;
    }
    const start = performance.now();
    evaluator.write(assessmentPacket(data.schedules, new Uint8Array(data.ciphertext)));
    const result = evaluator.read(evaluator.api.assess(data.count, Number(data.detail)));
    self.postMessage({
      id,
      workerMs: performance.now() - start,
      result: result.buffer,
      wasmMemory: evaluator.api.memory.buffer.byteLength,
    }, [result.buffer]);
  } catch (error) {
    self.postMessage({id, error: error.message});
  }
};
