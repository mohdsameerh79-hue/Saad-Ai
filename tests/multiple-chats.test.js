import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const native = await readFile(new URL("../android/app/src/main/java/com/saadai/app/MainActivity.kt", import.meta.url), "utf8");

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

test("Markdown parser recognizes headings, lists, tables, quotes and fenced code", () => {
  const start = app.indexOf("function parseMarkdownBlocks(source){");
  const end = app.indexOf("\nfunction appendInlineMarkdown", start);
  assert.ok(start >= 0 && end > start, "Markdown parser should exist");
  const parse = vm.runInNewContext("(" + app.slice(start, end) + ")");
  const blocks = JSON.parse(JSON.stringify(parse([
    "# Heading",
    "",
    "**bold** paragraph",
    "",
    "- first",
    "- second",
    "",
    "| Name | Value |",
    "| --- | --- |",
    "| A | 1 |",
    "",
    "> quoted",
    "",
    "```js",
    "const answer = 42;",
    "```"
  ].join("\n"))));
  assert.deepEqual(blocks.map(block => block.type), [
    "heading", "paragraph", "list", "table", "quote", "code"
  ]);
  assert.equal(blocks[2].items.length, 2);
  assert.deepEqual(blocks[3].headers, ["Name", "Value"]);
  assert.equal(blocks[4].text, "quoted");
  assert.equal(blocks[5].content, "const answer = 42;");
});

test("Markdown parsing keeps raw HTML as text content, not executable markup", () => {
  const start = app.indexOf("function parseMarkdownBlocks(source){");
  const end = app.indexOf("\nfunction appendInlineMarkdown", start);
  const parse = vm.runInNewContext("(" + app.slice(start, end) + ")");
  const blocks = JSON.parse(JSON.stringify(parse("<img src=x onerror=alert(1)>")));
  assert.equal(blocks[0].type, "paragraph");
  assert.equal(blocks[0].text, "<img src=x onerror=alert(1)>");
  assert.doesNotMatch(app.slice(start, app.indexOf("function updateAssistantMessage", end)), /innerHTML/);
});

test("assistant copy works in Android WebView through the native clipboard bridge", () => {
  assert.match(app, /window\.SaadNative\?\.copyText/);
  assert.match(native, /@JavascriptInterface fun copyText\(text: String\)/);
  assert.match(native, /ClipboardManager/);
  assert.match(native, /text\.take\(30000\)/);
});

test("privacy note mentions local chat storage only once", () => {
  assert.equal((html.match(/Chat history is saved on this device\./g) || []).length, 1);
});
