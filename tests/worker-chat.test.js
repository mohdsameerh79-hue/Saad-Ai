import test from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker.js";

function request(path, method = "POST", body) {
  return new Request("https://saad-ai.test" + path, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test("Worker health endpoint reports service status", async () => {
  const response = await worker.fetch(request("/health", "GET"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", service: "Saad AI" });
});

test("Worker chat rejects unsupported methods", async () => {
  const response = await worker.fetch(request("/api/chat", "GET"), {});
  assert.equal(response.status, 405);
});

test("Worker chat rejects malformed JSON", async () => {
  const response = await worker.fetch(new Request("https://saad-ai.test/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{"
  }), { AI: { run: async () => assert.fail("AI must not be called") } });
  assert.equal(response.status, 400);
});

test("Worker chat requires a non-empty message", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", { message: "  " }), {
    AI: { run: async () => assert.fail("AI must not be called") }
  });
  assert.equal(response.status, 400);
});

test("Worker chat returns 503 when the AI binding is unavailable", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", { message: "Hello" }), {});
  assert.equal(response.status, 503);
});

test("Worker chat validates conversation context before calling AI", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "current",
    messages: [{ role: "assistant", content: "not the current user message" }]
  }), { AI: { run: async () => assert.fail("AI must not be called") } });
  assert.equal(response.status, 400);
});

test("Worker chat sends the selected model and returns the AI reply", async () => {
  let model = "";
  let input;
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Assalamualaikum",
    messages: [{ role: "user", content: "Assalamualaikum" }]
  }), {
    AI: {
      run: async (selectedModel, payload) => {
        model = selectedModel;
        input = payload;
        return { response: "Wa alaikum assalam!" };
      }
    }
  });
  assert.equal(response.status, 200);
  assert.equal(model, "@cf/openai/gpt-oss-20b");
  assert.equal(input.max_tokens, 1200);
  assert.equal(input.messages.at(-1).content, "Assalamualaikum");
  assert.deepEqual(await response.json(), { reply: "Wa alaikum assalam!" });
});



test("Worker chat honors an explicitly configured model override", async () => {
  let model = "";
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Explain a simple idea",
    messages: [{ role: "user", content: "Explain a simple idea" }]
  }), {
    SAAD_AI_MODEL: "@cf/example/publisher-approved-model",
    AI: {
      run: async (selectedModel) => {
        model = selectedModel;
        return { response: "A clear explanation." };
      }
    }
  });
  assert.equal(response.status, 200);
  assert.equal(model, "@cf/example/publisher-approved-model");
});

test("Worker chat routes validated image questions to the vision model", async () => {
  let selectedModel = "";
  let input;
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Is tasveer mein kya hai?",
    messages: [{ role: "user", content: "Is tasveer mein kya hai?" }],
    image: "data:image/jpeg;base64,AAAA",
    userProfile: { language: "hi", style: "simple" }
  }), { AI: { run: async (model, payload) => { selectedModel = model; input = payload; return { answer: "Ek billi hai." }; } } });
  assert.equal(response.status, 200);
  assert.equal(selectedModel, "@cf/moondream/moondream3.1-9B-A2B");
  assert.equal(input.task, "query");
  assert.equal(input.image, "data:image/jpeg;base64,AAAA");
  assert.match(input.question, /Hindi/);
  assert.deepEqual(await response.json(), { reply: "Ek billi hai." });
});

test("Worker chat rejects unsupported image data", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Describe this",
    image: "data:text/html;base64,AAAA"
  }), { AI: { run: async () => assert.fail("AI must not be called") } });
  assert.equal(response.status, 400);
});

test("Worker chat routes validated image questions to the vision model", async () => {
  let selectedModel = "";
  let input;
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Is tasveer mein kya hai?",
    messages: [{ role: "user", content: "Is tasveer mein kya hai?" }],
    image: "data:image/jpeg;base64,AAAA",
    userProfile: { language: "hi", style: "simple" }
  }), { AI: { run: async (model, payload) => { selectedModel = model; input = payload; return { answer: "Ek billi hai." }; } } });
  assert.equal(response.status, 200);
  assert.equal(selectedModel, "@cf/moondream/moondream3.1-9B-A2B");
  assert.equal(input.task, "query");
  assert.equal(input.image, "data:image/jpeg;base64,AAAA");
  assert.match(input.question, /Hindi/);
  assert.deepEqual(await response.json(), { reply: "Ek billi hai." });
});

test("Worker chat rejects unsupported image data", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Describe this",
    image: "data:text/html;base64,AAAA"
  }), { AI: { run: async () => assert.fail("AI must not be called") } });
  assert.equal(response.status, 400);
});

test("Worker chat converts AI provider failures into a safe response", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", { message: "Hello" }), {
    AI: { run: async () => { throw new Error("private provider detail"); } }
  });
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "The AI service is temporarily unavailable. Please try again."
  });
});

test("Worker chat extracts PDF text before answering the user's question", async () => {
  let received = [];
  const ai = {
    toMarkdown: async ({ name, blob }) => {
      assert.equal(name, "attached-document.pdf");
      assert.equal(blob.type, "application/pdf");
      return { format: "markdown", data: "# Report\\nThe delivery date is Friday." };
    },
    run: async (_model, input) => { received = input.messages; return { response: "The delivery date is Friday." }; }
  };
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "What is the delivery date?",
    messages: [{ role: "user", content: "What is the delivery date?" }],
    pdf: "data:application/pdf;base64,JVBERi0x"
  }), { AI: ai });
  assert.equal(response.status, 200);
  assert.match(received.at(-1).content, /The delivery date is Friday/);
  assert.deepEqual(await response.json(), { reply: "The delivery date is Friday." });
});

test("Worker chat rejects malformed PDF data", async () => {
  const response = await worker.fetch(request("/api/chat", "POST", {
    message: "Read this",
    pdf: "data:text/plain;base64,AAAA"
  }), { AI: { run: async () => assert.fail("AI must not be called") } });
  assert.equal(response.status, 400);
});
