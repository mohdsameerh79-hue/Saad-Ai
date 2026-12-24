import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
const webIndex = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("Worker embedded HTML does not contain literal escaped newline artifacts", () => {
  assert.equal(worker.includes(String.fromCharCode(92, 92) + "n"), false);
});

test("Worker serves the same HTML entry point as the PWA", () => {
  const marker = 'const ASSETS={"/":';
  const markerIndex = worker.indexOf(marker);
  assert.notEqual(markerIndex, -1, "Worker root HTML asset should exist");

  const valueStart = markerIndex + marker.length;
  let valueEnd = valueStart + 1;
  let escaped = false;
  for (; valueEnd < worker.length; valueEnd++) {
    const character = worker[valueEnd];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === String.fromCharCode(92)) {
      escaped = true;
      continue;
    }
    if (character === '"') break;
  }

  assert.equal(JSON.parse(worker.slice(valueStart, valueEnd + 1)), webIndex);
});
