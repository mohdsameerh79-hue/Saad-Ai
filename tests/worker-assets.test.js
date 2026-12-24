import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../cloudflare/worker.js", import.meta.url), "utf8");

test("Worker embedded HTML does not contain literal escaped newline artifacts", () => {
  assert.equal(worker.includes("\\\\n"), false);
});

test("Worker embedded HTML includes the Saad AI application name metadata", () => {
  assert.match(worker, /<meta name=\\\\?"application-name\\\\?" content=\\\\?"Saad AI\\\\?">/);
});
