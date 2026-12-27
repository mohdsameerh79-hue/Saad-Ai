import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [html, js, css, apiChat] = await Promise.all([
  read("index.html"), read("app.js"), read("styles.css"), read("functions/api/chat.js")
]);

test("Home screen keeps profile, account, settings, and history inside the three-dot menu", () => {
  assert.match(html, /id="menuToggle"/);
  assert.match(html, /id="appMenu"/);
  assert.match(html, /id="profileOpen"/);
  assert.match(html, /id="accountOpen"/);
  assert.match(html, /id="settingsOpen"/);
  assert.match(html, /id="chatList"/);
  assert.doesNotMatch(html, /class="history-tools"/);
  const topbar = html.slice(html.indexOf('<header class="topbar">'), html.indexOf("</header>"));
  assert.doesNotMatch(topbar, /profileOpen|accountOpen|settingsOpen/);
});

test("Composer uses one compact row and opens optional tools on demand", () => {
  assert.match(html, /id="toolsToggle"/);
  assert.match(html, /id="composerTools" class="composer-tools" hidden/);
  assert.match(html, /id="mic"/);
  assert.match(html, /class="send send-icon"/);
  assert.match(html, /id="hint" class="sr-only"/);
  assert.match(css, /\.composer-tools\[hidden\]\{display:none!important\}/);
  assert.match(js, /setComposerToolsOpen/);
});

test("Saad AI identifies its founder without claiming ChatGPT created the app", () => {
  assert.match(html, /Founder &amp; Creator<\/span><strong>Sameer/);
  assert.match(apiChat, /created by its founder Sameer/i);
  assert.match(apiChat, /ChatGPT is not embedded as the app runtime/i);
});

test("Account panel has separate sign-in and sign-up modes with confirmation", () => {
  assert.match(html, /id="accountSignInMode"/);
  assert.match(html, /id="accountSignUpMode"/);
  assert.match(html, /id="accountPasswordConfirm"/);
  assert.match(html, /id="emailCreate"[^>]*hidden/);
  assert.match(js, /function setAccountMode\(mode\)/);
  assert.match(js, /password!==confirmation/);
  assert.match(js, /emailVerified===false/);
});

test("Updater tells users to install over the existing app and exposes update availability", () => {
  assert.match(html, /id="appVersionLabel"/);
  assert.match(html, /uninstall na karein/);
  assert.match(js, /setUpdateBadge\(true\)/);
  assert.match(js, /checkForAppUpdate\(false\)/);
  assert.match(css, /\.menu-toggle\.has-app-update::after/);
});
