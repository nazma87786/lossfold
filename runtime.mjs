import { engine, openedValues } from './engine.mjs';

const ASSESSMENT_TIMEOUT = 30000;

function callEvaluator(worker, kind, fields = {}, transfer = []) {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener('message', receive);
      worker.removeEventListener('error', onError);
      clearTimeout(timeout);
    };
    const receive = ({data}) => {
      if (data.id !== id) return;
      cleanup();
      if (data.error) reject(new Error(data.error));
      else resolve(data);
    };
    const onError = () => {
      cleanup();
      reject(new Error('The Primus evaluator could not start or complete the request.'));
    };
    const timeout = setTimeout(onError, ASSESSMENT_TIMEOUT);
    worker.addEventListener('message', receive);
    worker.addEventListener('error', onError);
    try {
      worker.postMessage({id, type:kind, ...fields}, transfer);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

export async function startRuntime() {
  if (!globalThis.crypto?.subtle || !globalThis.Worker || !globalThis.WebAssembly) {
    throw new Error('Open LossFold over HTTPS or localhost in a browser with WebAssembly and Web Crypto.');
  }

  const response = await fetch(new URL('./client.wasm', import.meta.url));
  if (!response.ok) throw new Error('The Primus client module could not load.');
  const owner = await engine(await response.arrayBuffer());
  const key = owner.read(owner.api.client_start());
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {type:'module'});

  try {
    const initialized = await callEvaluator(worker, 'init', {key:key.buffer}, [key.buffer]);
    if (initialized.exports.some(name => /client|open_output|decrypt|encrypt/.test(name))) {
      throw new Error('The evaluator has unexpected client operations.');
    }
  } catch (error) {
    worker.terminate();
    throw error;
  }

  return {
    seal(losses) {
      owner.write(Uint8Array.from(losses));
      return owner.read(owner.api.client_encrypt());
    },
    async assess(schedules, ciphertext, rows, detail = false) {
      const mode = detail === 'gaps' ? 2 : detail ? 1 : 0;
      const outputCount = mode === 2 ? rows * 6 : mode === 1 ? rows * 8 : 4;
      const response = await callEvaluator(worker, 'assess', {
        schedules,
        ciphertext:ciphertext.buffer,
        count:rows,
        mode,
      });
      const result = new Uint8Array(response.result);
      const stride = ciphertext.byteLength / rows;
      if (!Number.isInteger(stride) || result.byteLength !== outputCount * stride) {
        throw new Error('The Primus evaluator returned an invalid result length.');
      }
      const values = openedValues(owner, result, outputCount);
      return {values, milliseconds: response.workerMs};
    },
    dispose() {
      worker.terminate();
    },
  };
}
