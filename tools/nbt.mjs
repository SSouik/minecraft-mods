// Little-endian NBT (Bedrock's format for level.dat and .mcstructure files): read and write.
// Values: { type, value } for every tag, so files round-trip exactly.
//   compound value = Map(name -> tag); list value = { type: <element type>, items: [tag value, ...] }
//   long value = BigInt; byte/short/int = number; float/double = number; string = string;
//   byte_array / int_array / long_array value = array of numbers (BigInt for long_array).
export const T = { end: 0, byte: 1, short: 2, int: 3, long: 4, float: 5, double: 6, byte_array: 7, string: 8, list: 9, compound: 10, int_array: 11, long_array: 12 };

export function read(buf) {
  let at = 0;
  const str = () => {
    const n = buf.readUInt16LE(at);
    at += 2;
    const s = buf.toString("utf8", at, at + n);
    at += n;
    return s;
  };
  const payload = (type) => {
    switch (type) {
      case T.byte: return buf.readInt8(at++);
      case T.short: { const v = buf.readInt16LE(at); at += 2; return v; }
      case T.int: { const v = buf.readInt32LE(at); at += 4; return v; }
      case T.long: { const v = buf.readBigInt64LE(at); at += 8; return v; }
      case T.float: { const v = buf.readFloatLE(at); at += 4; return v; }
      case T.double: { const v = buf.readDoubleLE(at); at += 8; return v; }
      case T.string: return str();
      case T.byte_array: case T.int_array: case T.long_array: {
        const n = buf.readInt32LE(at);
        at += 4;
        const el = type === T.byte_array ? T.byte : type === T.int_array ? T.int : T.long;
        return Array.from({ length: n }, () => payload(el));
      }
      case T.list: {
        const el = buf.readUInt8(at++);
        const n = buf.readInt32LE(at);
        at += 4;
        return { type: el, items: Array.from({ length: n }, () => payload(el)) };
      }
      case T.compound: {
        const map = new Map();
        for (;;) {
          const t = buf.readUInt8(at++);
          if (t === T.end) return map;
          const name = str();
          map.set(name, { type: t, value: payload(t) });
        }
      }
      default: throw new Error(`Unknown NBT tag type ${type} at byte ${at}`);
    }
  };
  const type = buf.readUInt8(at++);
  const name = str();
  return { name, type, value: payload(type) };
}

export function write(root) {
  const parts = [];
  const num = (size, fn) => { const b = Buffer.alloc(size); fn(b); parts.push(b); };
  const str = (s) => { const b = Buffer.from(s, "utf8"); num(2, (x) => x.writeUInt16LE(b.length)); parts.push(b); };
  const payload = (type, v) => {
    switch (type) {
      case T.byte: return num(1, (b) => b.writeInt8(v));
      case T.short: return num(2, (b) => b.writeInt16LE(v));
      case T.int: return num(4, (b) => b.writeInt32LE(v));
      case T.long: return num(8, (b) => b.writeBigInt64LE(BigInt(v)));
      case T.float: return num(4, (b) => b.writeFloatLE(v));
      case T.double: return num(8, (b) => b.writeDoubleLE(v));
      case T.string: return str(v);
      case T.byte_array: case T.int_array: case T.long_array: {
        num(4, (b) => b.writeInt32LE(v.length));
        const el = type === T.byte_array ? T.byte : type === T.int_array ? T.int : T.long;
        return v.forEach((x) => payload(el, x));
      }
      case T.list:
        num(1, (b) => b.writeUInt8(v.type));
        num(4, (b) => b.writeInt32LE(v.items.length));
        return v.items.forEach((x) => payload(v.type, x));
      case T.compound:
        for (const [name, tag] of v) {
          num(1, (b) => b.writeUInt8(tag.type));
          str(name);
          payload(tag.type, tag.value);
        }
        return num(1, (b) => b.writeUInt8(T.end));
      default: throw new Error(`Unknown NBT tag type ${type}`);
    }
  };
  num(1, (b) => b.writeUInt8(root.type));
  str(root.name ?? "");
  payload(root.type, root.value);
  return Buffer.concat(parts);
}

// Shorthands for building tags.
export const tag = {
  byte: (v) => ({ type: T.byte, value: v }),
  int: (v) => ({ type: T.int, value: v }),
  string: (v) => ({ type: T.string, value: v }),
  compound: (entries = {}) => ({ type: T.compound, value: new Map(Object.entries(entries)) }),
  list: (type, items) => ({ type: T.list, value: { type, items } }),
};

// level.dat = 4-byte storage version + 4-byte length + NBT.
export function readLevelDat(buf) {
  return { storageVersion: buf.readInt32LE(0), root: read(buf.subarray(8)) };
}
export function writeLevelDat({ storageVersion, root }) {
  const body = write(root);
  const head = Buffer.alloc(8);
  head.writeInt32LE(storageVersion, 0);
  head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
