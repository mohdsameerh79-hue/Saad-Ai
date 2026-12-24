import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
const webIndex = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("Worker embedded HTML does not contain literal escaped newline artifacts", () => {
  assert.equal(worker.includes("\\\\n"), false);
});

test("Worker serves the same HTML entry point as the PWA", () => {
  const match = worker.match(/const ASSETS=\\{\\s*"\\/":("(?:\\\\.|[^"\\\\])*")/s);
  assert.ok(match, "Worker root HTML asset should exist");
  assert.equal(JSON.parse(match[1]), webIndex);
});
