// Lens for LossFold's documented WASM mailbox. No secret is serialized here.
export async function engine(binary) {
  let instance;
  const imports = {
    lossfold_platform: {
      browser_random(pointer, byteLength) {
        const memory = new Uint8Array(instance.memory.buffer);
        for (let offset = 0; offset < byteLength; offset += 65536) {
          crypto.getRandomValues(memory.subarray(
            pointer + offset, pointer + Math.min(offset + 65536, byteLength),
          ));
        }
      },
    },
  };
  const loaded = await WebAssembly.instantiate(binary, imports);
  instance = loaded.instance.exports;

  function map(bytes) {
    const offset = instance.packet(bytes);
    if (!offset || offset + bytes > instance.memory.buffer.byteLength) {
      throw new Error('WASM mailbox length exceeds its capacity.');
    }
    return new Uint8Array(instance.memory.buffer, offset, bytes);
  }

  return {
    api: instance,
    write(payload) {
      map(payload.byteLength).set(payload);
    },
    read(bytes) {
      if (!bytes || bytes !== instance.packet_len()) throw new Error('Primus rejected the packet.');
      return Uint8Array.from(map(bytes));
    },
  };
}

export function assessmentPacket(terms, sealedCases) {
  if (terms.length !== 2 || terms.some(schedule => schedule.length !== 5) ||
      terms.flat().some(value => !Number.isInteger(value) || value < 0 || value > 15)) {
    throw new Error('Coverage fields are outside the evaluator format.');
  }
  const payload = new Uint8Array(10 + sealedCases.byteLength);
  payload.set(terms[0], 0);
  payload.set(terms[1], 5);
  payload.set(sealedCases, 10);
  return payload;
}

export function openedValues(client, ciphertext, lanes) {
  client.write(ciphertext);
  const result = client.read(client.api.open_outputs(lanes));
  if (result.byteLength !== lanes * 2) throw new Error('Invalid decrypted result length.');
  const decoded = new DataView(result.buffer, result.byteOffset, result.byteLength);
  return Array.from({length:lanes}, (_, index) => decoded.getUint16(index * 2, true));
}
