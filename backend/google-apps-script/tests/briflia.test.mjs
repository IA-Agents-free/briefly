import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const scriptSource = await readFile(new URL("../Code.gs", import.meta.url), "utf8");

function createAppsScriptHarness(initialProperties = {}) {
  const properties = new Map(Object.entries(initialProperties));
  const cache = new Map();
  const requests = [];
  const context = {
    console: { error() {} },
    Date,
    JSON,
    Math,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => properties.get(key) || null,
        setProperty: (key, value) => properties.set(key, String(value)),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => cache.get(key) || null,
        put: (key, value) => cache.set(key, String(value)),
        remove: (key) => cache.delete(key),
      }),
    },
    LockService: {
      getScriptLock: () => ({ waitLock() {}, releaseLock() {} }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" },
      getUuid: randomUUID,
      computeDigest: (algorithm, value) => [...createHash(algorithm).update(value).digest()],
      computeHmacSha256Signature: (value, secret) => [
        ...createHmac("sha256", secret).update(value).digest(),
      ],
      base64EncodeWebSafe: (value) => Buffer.from(value).toString("base64url"),
      base64DecodeWebSafe: (value) => [...Buffer.from(value, "base64url")],
      newBlob: (value) => ({
        getDataAsString: () => Buffer.from(value).toString("utf8"),
      }),
      formatDate: (date) => date.toISOString().slice(0, 10).replace(/-/g, ""),
    },
    UrlFetchApp: {
      fetch: (url, options) => {
        requests.push({ url, options });
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Réponse fondée " }, { text: "sur l’article." }] } }],
          }),
        };
      },
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (text) => ({
        text,
        setMimeType() { return this; },
      }),
    },
  };
  runInNewContext(scriptSource, context);
  return { context, properties, requests };
}

function issueToken(context) {
  return context.createSessionToken({ id: "account-1", email: "lecteur@example.fr" });
}

function post(context, body) {
  return JSON.parse(context.doPost({ postData: { contents: JSON.stringify(body) } }).text);
}

test("authenticates the signed session and calls Gemini with bounded article context", () => {
  const { context, requests } = createAppsScriptHarness({
    BRIFLIA_API_KEY: "server-only-test-key",
    BRIFLIA_MODEL: "gemini-3.6-flash",
  });
  const result = post(context, {
    action: "ask-briflia",
    token: issueToken(context),
    article: { title: "Titre".repeat(100), summary: "S".repeat(1800), source: "Euronews" },
    history: [
      { role: "user", content: "Question précédente" },
      { role: "assistant", content: "Réponse précédente" },
      null,
      { role: "system", content: "ignored" },
    ],
    question: "P".repeat(1100),
  });

  assert.deepEqual(result, { ok: true, answer: "Réponse fondée sur l’article." });
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent",
  );
  assert.equal(requests[0].options.headers["x-goog-api-key"], "server-only-test-key");
  const payload = JSON.parse(requests[0].options.payload);
  assert.ok(payload.systemInstruction.parts[0].text.includes("Titre".repeat(80)));
  assert.ok(!payload.systemInstruction.parts[0].text.includes("Titre".repeat(81)));
  assert.equal(payload.contents.length, 3);
  assert.equal(payload.contents[0].role, "user");
  assert.equal(payload.contents[0].parts[0].text, "Question précédente");
  assert.equal(payload.contents[1].role, "model");
  assert.equal(payload.contents[1].parts[0].text, "Réponse précédente");
  assert.equal(payload.contents[2].role, "user");
  assert.equal(payload.contents[2].parts[0].text.length, 1000);
  assert.equal(payload.generationConfig.maxOutputTokens, 700);
  assert.equal(JSON.stringify(result).includes("server-only-test-key"), false);
});

test("rejects invalid sessions and missing provider configuration", () => {
  const { context, properties, requests } = createAppsScriptHarness({
    BRIFLIA_API_KEY: "server-only-test-key",
    BRIFLIA_MODEL: "gemini-3.6-flash",
  });
  const invalidSession = post(context, {
    action: "ask-briflia",
    token: "invalid-token",
    article: { title: "Article" },
    question: "Pourquoi ?",
  });
  assert.equal(invalidSession.ok, false);
  assert.match(invalidSession.error, /Session invalide/);

  properties.delete("BRIFLIA_API_KEY");
  const unconfigured = post(context, {
    action: "ask-briflia",
    token: issueToken(context),
    article: { title: "Article" },
    question: "Pourquoi ?",
  });
  assert.equal(unconfigured.ok, false);
  assert.match(unconfigured.error, /pas encore configurée/);
  assert.equal(requests.length, 0);
});

test("applies account cooldown and global daily limit", () => {
  const config = {
    BRIFLIA_API_KEY: "server-only-test-key",
    BRIFLIA_MODEL: "gemini-3.6-flash",
    BRIFLIA_DAILY_LIMIT: "1",
  };
  const { context, properties, requests } = createAppsScriptHarness(config);
  const request = {
    action: "ask-briflia",
    token: issueToken(context),
    article: { title: "Article" },
    question: "Pourquoi ?",
  };

  assert.equal(post(context, request).ok, true);
  assert.match(post(context, request).error, /Attendez quelques secondes/);
  assert.equal(requests.length, 1);

  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const limited = createAppsScriptHarness({
    ...config,
    BRIFLIA_DAILY_USAGE: JSON.stringify({ date, count: 1 }),
  });
  const response = post(limited.context, {
    ...request,
    token: issueToken(limited.context),
  });
  assert.match(response.error, /limite quotidienne/);
  assert.equal(limited.requests.length, 0);
  assert.ok(properties.has("BRIFLIA_DAILY_USAGE"));
});
