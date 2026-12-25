import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("account password is cleared from the UI and request argument array immediately after native handoff", () => {
  const start = app.indexOf("async function runAccountAction");
  const end = app.indexOf("\ndocument.querySelector(\"#googleSignIn\")", start);
  assert.notEqual(start, -1, "account action handler should exist");
  assert.notEqual(end, -1, "account action handler should end before the sign-in listeners");
  const handler = app.slice(start, end);
  assert.match(handler, /const pending=nativeAuthCall\(method,args\)/);
  assert.match(handler, /if\(method===\"signInWithEmail\"\|\|method===\"createAccount\"\)/);
  assert.match(handler, /passwordInput\.value=\"\"/);
  assert.match(handler, /args\.fill\(\"\"\)/);
  assert.match(handler, /const result=await pending/);
});

test("account profile values are rendered as text rather than injected HTML", () => {
  const start = app.indexOf("function renderAccount(user)");
  const end = app.indexOf("\ndocument.querySelector(\"#accountOpen\")", start);
  assert.notEqual(start, -1);
  const renderer = app.slice(start, end);
  assert.ok(renderer.includes('document.querySelector("#accountDisplayName").textContent'));
  assert.ok(renderer.includes('document.querySelector("#accountDisplayEmail").textContent'));
  assert.doesNotMatch(renderer, /\.innerHTML\s*=/);
});
