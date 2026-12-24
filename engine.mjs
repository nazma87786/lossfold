export async function engine(bytes) {
  let api;
  const imports = { lossfold: {
    fill_random(pointer, length) {
      crypto.getRandomValues(new Uint8Array(api.memory.buffer, pointer, length));
    },
  } };
  const module = await WebAssembly.instantiate(bytes, imports);
  api = module.instance.exports;
  return {
    api,
    write(bytes) {
      const pointer = api.packet(bytes.byteLength);
      if (!pointer) throw new Error('Packet exceeds WASM capacity');
      new Uint8Array(api.memory.buffer, pointer, bytes.byteLength).set(bytes);
    },
    read(length) {
      if (length === 0 || length !== api.packet_len()) throw new Error('Primus rejected packet');
      return new Uint8Array(api.memory.buffer, api.packet(length), length).slice();
    },
  };
}

export function assessmentPacket(schedules, ciphertext) {
  const packet = new Uint8Array(10 + ciphertext.byteLength);
  packet.set(schedules.flat());
  packet.set(ciphertext, 10);
  return packet;
}

export function openedValues(owner, ciphertext, count) {
  owner.write(ciphertext);
  const bytes = owner.read(owner.api.open_outputs(count));
  const view = new DataView(bytes.buffer);
  return Array.from({length: count}, (_, idx) => view.getUint16(idx * 2, true));
}
