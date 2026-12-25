import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");

function readEmbeddedAsset(path) {
  const marker = JSON.stringify(path) + ":";
  const markerIndex = worker.indexOf(marker);
  assert.notEqual(markerIndex, -1, `Worker asset ${path} should exist`);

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

  return JSON.parse(worker.slice(valueStart, valueEnd + 1));
}

test("Worker embedded assets match the PWA source files", async () => {
  const pairs = [
    ["/", "../index.html"],
    ["/app.js", "../app.js"],
    ["/styles.css", "../styles.css"],
    ["/manifest.webmanifest", "../manifest.webmanifest"],
    ["/sw.js", "../sw.js"],
    ["/logo.svg", "../logo.svg"]
  ];

  for (const [path, file] of pairs) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.equal(readEmbeddedAsset(path), source, `Worker asset ${path} differs from ${file}`);
  }
});

test("Worker embedded assets preserve the new Markdown renderer and cache version", () => {
  assert.match(readEmbeddedAsset("/app.js"), /function renderAssistantMarkdown/);
  assert.match(readEmbeddedAsset("/sw.js"), /saad-ai-shell-v12/);
});
