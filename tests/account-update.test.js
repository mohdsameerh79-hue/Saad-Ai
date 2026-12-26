import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [html, js, kotlin, gradle, androidWorkflow, releaseWorkflow] = await Promise.all([
  read("index.html"),
  read("app.js"),
  read("android/app/src/main/java/com/saadai/app/MainActivity.kt"),
  read("android/app/build.gradle.kts"),
  read(".github/workflows/android.yml"),
  read(".github/workflows/release-android.yml")
]);

test("Sign-up asks for a name, valid email, password confirmation, and an eight-character minimum", () => {
  assert.match(html, /id="accountSignUpMode"/);
  assert.match(html, /id="accountPasswordConfirm"/);
  assert.match(js, /password!==confirmation/);
  assert.match(js, /password.length<8/);
  assert.match(kotlin, /password.length !in 8\.\.128/);
});

test("Firebase registration sends an email-verification link and reports verified status", () => {
  assert.match(kotlin, /user\.sendEmailVerification\(\)/);
  assert.match(kotlin, /user\.isEmailVerified/);
  assert.match(kotlin, /finishAccountCreation/);
  assert.match(js, /emailVerified===false/);
  assert.match(js, /verification link check karein/);
});

test("Updater shows installed app version and preserves in-place PackageInstaller behavior", () => {
  assert.match(kotlin, /fun getAppVersion\(\): String = BuildConfig\.VERSION_NAME/);
  assert.match(js, /getAppVersion\?\.\(\)/);
  assert.match(html, /Update isi installed app ke upar install hota hai/);
  assert.match(kotlin, /PackageInstaller\.SessionParams\.MODE_FULL_INSTALL/);
  assert.match(kotlin, /signingCertificateSha256\(archive\)/);
});

test("APK building only runs after an explicit manual opt-in", () => {
  assert.match(androidWorkflow, /build_apk:/);
  assert.match(androidWorkflow, /default: false/);
  assert.match(androidWorkflow, /github\.event_name == 'workflow_dispatch' && inputs\.build_apk == true/);
  assert.match(releaseWorkflow, /owner_approved:/);
  assert.match(releaseWorkflow, /default: false/);
  assert.match(releaseWorkflow, /github\.event_name == 'workflow_dispatch' && inputs\.owner_approved == true/);
});

test("New version increments versionCode without changing package identity", () => {
  assert.match(gradle, /applicationId = "com\.saadai\.app"/);
  assert.match(gradle, /versionCode = 10/);
  assert.match(gradle, /versionName = "1\.4\.3"/);
});
