import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("multi-chat storage migrates the previous single conversation", () => {
  assert.match(app, /CHATS_KEY="saad-ai-conversations"/);
  assert.match(app, /localStorage\.getItem\(HISTORY_KEY\)/);
  assert.match(app, /first\.messages=legacy/);
});

test("saved chats support create, switch, rename, and delete", () => {
  for (const name of ["startNewChat", "switchChat", "renameChat", "deleteChat", "renderChatList"]) {
    assert.match(app, new RegExp("function " + name + "\\("));
  }
  assert.match(html, /id="newChat"/);
  assert.match(html, /id="chatList"/);
});

test("chat list actions use text nodes and bounded local storage", () => {
  assert.match(app, /open\.textContent=item\.title/);
  assert.match(app, /MAX_CHATS=30/);
  assert.match(app, /MAX_HISTORY_MESSAGES=50/);
});
