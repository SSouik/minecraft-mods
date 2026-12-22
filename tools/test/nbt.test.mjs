// Tests for tools/nbt.mjs (little-endian NBT, used by tools/gametest.mjs for level.dat and the test structure).
import assert from "node:assert/strict";
import { test } from "node:test";
import { read, readLevelDat, T, tag, write, writeLevelDat } from "../nbt.mjs";

const sample = () =>
  tag.compound({
    b: tag.byte(-3),
    i: tag.int(123456),
    l: { type: T.long, value: 9007199254740993n },
    f: { type: T.float, value: 1.5 },
    d: { type: T.double, value: -2.25 },
    s: tag.string("héllo"),
    ints: tag.list(T.int, [1, 2, 3]),
    nested: tag.compound({ x: tag.byte(1) }),
    empty: tag.list(T.compound, []),
    arr: { type: T.int_array, value: [7, -8] },
  });

test("write then read gives the same tags back, byte for byte", () => {
  const bytes = write(sample());
  const back = read(bytes);
  assert.equal(back.type, T.compound);
  assert.equal(back.value.get("l").value, 9007199254740993n);
  assert.equal(back.value.get("s").value, "héllo");
  assert.deepEqual(back.value.get("ints").value, { type: T.int, items: [1, 2, 3] });
  assert.equal(back.value.get("nested").value.get("x").value, 1);
  assert.ok(write(back).equals(bytes));
});

test("level.dat header holds the storage version and the body length", () => {
  const buf = writeLevelDat({ storageVersion: 10, root: sample() });
  assert.equal(buf.readInt32LE(0), 10);
  assert.equal(buf.readInt32LE(4), buf.length - 8);
  const back = readLevelDat(buf);
  assert.equal(back.storageVersion, 10);
  assert.equal(back.root.value.get("i").value, 123456);
});
