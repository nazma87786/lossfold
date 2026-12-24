import { engine, assessmentPacket } from './engine.mjs';

let session;
self.addEventListener('message', async ({data}) => {
  const id = data.id;
  const started = performance.now();
  try {
    if (data.type === 'init') {
      const response = await fetch(new URL('./evaluator.wasm', import.meta.url));
      if (!response.ok) throw new Error('Primus evaluator assets could not load.');
      session = await engine(await response.arrayBuffer());
      session.write(new Uint8Array(data.key));
      if (session.api.evaluator_start() !== 1) {
        session = undefined;
        throw new Error('Invalid evaluation-key envelope.');
      }
      self.postMessage({
        id, workerMs:performance.now() - started, exports:Object.keys(session.api),
        wasmMemory:session.api.memory.buffer.byteLength,
      });
      return;
    }
    if (!session || data.type !== 'assess') throw new Error('No valid evaluation session.');
    const sealed = new Uint8Array(data.ciphertext);
    session.write(assessmentPacket(data.schedules, sealed));
    const operation = data.mode ?? Number(data.detail);
    const output = session.read(session.api.assess(data.count, operation)).buffer;
    self.postMessage({
      id, result:output, workerMs:performance.now() - started,
      wasmMemory:session.api.memory.buffer.byteLength,
    }, [output]);
  } catch (error) {
    self.postMessage({id, error:error.message});
  }
});
