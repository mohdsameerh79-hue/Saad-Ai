import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [html, js, kotlin, receiver, manifest, gradle, releaseWorkflow, androidBuildWorkflow] = await Promise.all([
  read("index.html"),
  read("app.js"),
  read("android/app/src/main/java/com/saadai/app/MainActivity.kt"),
  read("android/app/src/main/java/com/saadai/app/SaadInstallReceiver.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/build.gradle.kts"),
  read(".github/workflows/release-android.yml"),
  read(".github/workflows/android.yml")
]);

test("Settings screen exposes manual update check and install controls", () => {
  assert.match(html, /id="appUpdateStatus"/);
  assert.match(html, /id="checkAppUpdate"/);
  assert.match(html, /id="installAppUpdate"/);
  assert.match(js, /checkForAppUpdate/);
  assert.match(js, /installUpdate/);
});

test("Native updater only checks official Saad AI releases and verifies APK SHA-256", () => {
  assert.match(kotlin, /api\.github\.com\/repos\/mohdsameerh79-hue\/Saad-Ai\/releases\/latest/);
  assert.match(kotlin, /releases\/download\//);
  assert.match(kotlin, /MessageDigest\.getInstance\("SHA-256"\)/);
  assert.match(kotlin, /actualSha\.equals\(update\.sha256, ignoreCase = true\)/);
  assert.match(kotlin, /archive\.packageName == packageName/);
  assert.match(kotlin, /archiveVersion > BuildConfig\.VERSION_CODE/);
  assert.match(kotlin, /archiveVersion == update\.expectedVersionCode/);
  assert.match(kotlin, /archive\.versionName == update\.expectedVersionName/);
  assert.match(kotlin, /expectedVersionCode: String/);
  assert.match(kotlin, /expectedVersionName: String/);
  assert.match(js, /String\(appUpdateAvailable\.versionCode\)/);
  assert.match(js, /appUpdateAvailable\.versionName/);
  assert.match(kotlin, /val maxApkBytes = 200L \* 1024L \* 1024L/);
  assert.match(kotlin, /update\.expectedSizeBytes/);
  assert.match(kotlin, /signingCertificateSha256\(installedPackageInfo\(\)\)/);
  assert.match(kotlin, /signingCertificateSha256\(archive\)/);
  assert.match(js, /appUpdateAvailable\.signingCertSha256/);
  assert.match(js, /appUpdateAvailable\.apkSizeBytes/);
});

test("Android installer keeps system confirmation and requests permission only for user-approved update", () => {
  assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/);
  assert.match(manifest, /SaadInstallReceiver/);
  assert.match(kotlin, /Settings\.ACTION_MANAGE_UNKNOWN_APP_SOURCES/);
  assert.match(kotlin, /PackageInstaller\.SessionParams\.MODE_FULL_INSTALL/);
  assert.match(receiver, /PackageInstaller\.STATUS_PENDING_USER_ACTION/);
  assert.match(receiver, /PackageInstaller\.STATUS_SUCCESS/);
});

test("Signed test workflow packages a private APK artifact without publishing a public release", () => {
  assert.match(releaseWorkflow, /workflow_dispatch:/);
  assert.match(releaseWorkflow, /export SAAD_ANDROID_KEYSTORE_PATH=/);
  assert.match(releaseWorkflow, /actions\/upload-artifact@v4/);
  assert.match(releaseWorkflow, /name: saad-ai-test-build/);
  assert.doesNotMatch(releaseWorkflow, /gh release create/);
  assert.doesNotMatch(releaseWorkflow, /tags:\s*\n\s+- "v\*"/);
  assert.match(releaseWorkflow, /update\.json/);
  assert.match(releaseWorkflow, /apkSha256/);
  assert.match(releaseWorkflow, /apkSizeBytes/);
  assert.match(releaseWorkflow, /signingCertSha256/);
  assert.match(releaseWorkflow, /99F2FCC533A49E728F3DABFB201ED936D9D6E7ACEDD0FA4B7B13D6C35F6BF04F/);
});

test("Updater release advances app identity without changing its package name", () => {
  assert.match(gradle, /applicationId = "com\.saadai\.app"/);
  assert.match(gradle, /versionCode = 12/);
  assert.match(gradle, /versionName = "1\.4\.5"/);
});

test("Android CI pins the release signer and verifies the Gradle version dynamically", () => {
  assert.match(androidBuildWorkflow, /99F2FCC533A49E728F3DABFB201ED936D9D6E7ACEDD0FA4B7B13D6C35F6BF04F/);
  assert.match(androidBuildWorkflow, /VERSION_CODE=/);
  assert.match(androidBuildWorkflow, /VERSION_NAME=/);
  assert.match(androidBuildWorkflow, /versionCode=\x27\$VERSION_CODE\x27 versionName=\x27\$VERSION_NAME\x27/);
});
