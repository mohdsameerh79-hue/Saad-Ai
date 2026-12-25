import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");

test("browser and Android chat requests both include saved user preferences", () => {
  assert.match(app, /JSON\.stringify\(\{message,language:profile\.language\|\|"auto",messages,userProfile:profile\}\)/);
  assert.match(app, /sendChat\(JSON\.stringify\(\{message,language:"auto",messages,userProfile:profile\}\),id\)/);
  assert.match(worker, /const name=typeof p\.name==="string"/);
});

test("a delayed answer is stored only in its originating conversation", () => {
  assert.match(app, /const target=sessions\.find\(x=>x\.id===replyChatId\)/);
  assert.match(app, /if\(target\.id===activeChatId\)\{pending\.querySelector\("p"\)\.textContent=reply/);
  assert.match(app, /if\(replyChatId===activeChatId\)speak\(reply\)/);
  assert.match(app, /if\(replyChatId===activeChatId\)pending\.querySelector\("p"\)\.textContent="Kuchh gadbad hui/);
});
