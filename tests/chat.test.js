import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/chat.js";

function context(body, ai = async () => ({ response: "Assalamualaikum! Main Saad AI hoon." }), extraEnv = {}) {
  return {
    request: new Request("https://example.test/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body
    }),
    env: { AI: { run: ai }, ...extraEnv }
  };
}

test("rejects invalid JSON", async () => {
  const response = await onRequestPost(context("{"));
  assert.equal(response.status, 400);
});

test("rejects missing message", async () => {
  const response = await onRequestPost(context(JSON.stringify({ other: "value" })));
  assert.equal(response.status, 400);
});

test("rejects blank message", async () => {
  const response = await onRequestPost(context(JSON.stringify({ message: "   " })));
  assert.equal(response.status, 400);
});

test("rejects messages over 4,000 characters", async () => {
  const response = await onRequestPost(context(JSON.stringify({ message: "x".repeat(4001) })));
  assert.equal(response.status, 413);
});

test("returns the AI response and uses the configured model", async () => {
  let usedModel = "";
  const response = await onRequestPost(context(
    JSON.stringify({ message: "Assalamualaikum" }),
    async (model) => {
      usedModel = model;
      return { response: "Wa alaikum assalam!" };
    },
    { SAAD_AI_MODEL: "test-model" }
  ));
  assert.equal(response.status, 200);
  assert.equal(usedModel, "test-model");
  assert.deepEqual(await response.json(), { reply: "Wa alaikum assalam!" });
});

test("uses the current multilingual free-tier default model", async () => {
  let usedModel = "";
  const response = await onRequestPost(context(
    JSON.stringify({ message: "Hello" }),
    async (model) => {
      usedModel = model;
      return { response: "Hello!" };
    }
  ));
  assert.equal(response.status, 200);
  assert.equal(usedModel, "@cf/zai-org/glm-4.7-flash");
});

test("returns a safe error when AI binding is missing", async () => {
  const ctx = context(JSON.stringify({ message: "Hello" }));
  ctx.env.AI = undefined;
  const response = await onRequestPost(ctx);
  assert.equal(response.status, 503);
});

test("does not expose provider errors", async () => {
  const response = await onRequestPost(context(
    JSON.stringify({ message: "Hello" }),
    async () => { throw new Error("private provider detail"); }
  ));
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.error.includes("private provider detail"), false);
});

test("rejects empty model responses", async () => {
  const response = await onRequestPost(context(
    JSON.stringify({ message: "Hello" }),
    async () => ({ response: "   " })
  ));
  assert.equal(response.status, 502);
});
