import test from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker.js";

function request(path, method = "GET", body, token) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  return new Request("https://saad-ai.test" + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test("settings GET returns safe defaults when KV has no saved value", async () => {
  const response = await worker.fetch(request("/api/settings"), {
    SAAD_SETTINGS: { get: async () => null }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.settings.theme, "emerald");
  assert.equal(data.settings.assistantName, "Saad AI");
  assert.equal(data.settings.welcomeTitle, "Welcome");
  assert.match(data.settings.welcomeText, /Welcome to Saad AI/);
});

test("settings GET merges saved values over defaults", async () => {
  const response = await worker.fetch(request("/api/settings"), {
    SAAD_SETTINGS: { get: async () => ({ theme: "midnight", assistantName: "Saad" }) }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.settings.theme, "midnight");
  assert.equal(data.settings.assistantName, "Saad");
  assert.equal(data.settings.welcomeTitle, "Welcome");
});

test("settings POST rejects requests without configured storage", async () => {
  const response = await worker.fetch(request("/api/settings", "POST", { settings: { theme: "light" } }), {});
  assert.equal(response.status, 503);
});

test("settings POST rejects an invalid admin token", async () => {
  const response = await worker.fetch(request("/api/settings", "POST", { settings: { theme: "light" } }, "wrong"), {
    SAAD_SETTINGS: { put: async () => assert.fail("must not write") },
    SAAD_ADMIN_TOKEN: "correct"
  });
  assert.equal(response.status, 401);
});

test("settings POST rejects unsupported theme values", async () => {
  const response = await worker.fetch(request("/api/settings", "POST", { settings: { theme: "custom-script" } }, "secret"), {
    SAAD_SETTINGS: { put: async () => assert.fail("must not write") },
    SAAD_ADMIN_TOKEN: "secret"
  });
  assert.equal(response.status, 400);
});

test("settings POST validates and persists allowed settings", async () => {
  let savedKey = "";
  let savedValue = "";
  const response = await worker.fetch(request("/api/settings", "POST", {
    settings: { theme: "midnight", accent: "#123456", assistantName: "Saad AI" }
  }, "secret"), {
    SAAD_SETTINGS: {
      put: async (key, value) => { savedKey = key; savedValue = value; }
    },
    SAAD_ADMIN_TOKEN: "secret"
  });
  assert.equal(response.status, 200);
  assert.equal(savedKey, "public-settings");
  assert.deepEqual(JSON.parse(savedValue), {
    theme: "midnight", accent: "#123456", assistantName: "Saad AI"
  });
  const data = await response.json();
  assert.equal(data.settings.theme, "midnight");
});
