import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const pairs = [
  ["index.html", "android/app/src/main/assets/web/index.html"],
  ["app.js", "android/app/src/main/assets/web/app.js"],
  ["styles.css", "android/app/src/main/assets/web/styles.css"]
];

test("PWA and Android bundled web assets stay byte-for-byte identical", async () => {
  for (const [webPath, androidPath] of pairs) {
    const [webAsset, androidAsset] = await Promise.all([
      readFile(new URL(`../${webPath}`, import.meta.url), "utf8"),
      readFile(new URL(`../${androidPath}`, import.meta.url), "utf8")
    ]);
    assert.equal(androidAsset, webAsset, `${webPath} differs from ${androidPath}`);
  }
});

const androidGradle = await readFile(new URL("../android/app/build.gradle.kts", import.meta.url), "utf8");
test("Android release version advances for the 1.4.1 update-reliability release", () => {
  assert.match(androidGradle, /versionCode = 9/);
  assert.match(androidGradle, /versionName = "1.4.2"/);
});
