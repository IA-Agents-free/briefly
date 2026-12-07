import test from "node:test";
import assert from "node:assert/strict";
import { requestAccountCode, verifyAccountCode } from "../account.mjs";

test("validates and normalizes required account details", async () => {
  let request;
  await requestAccountCode("https://example.test/account", {
    name: "  Alex Exemple ",
    email: "  ALEX@example.test ",
  }, async (_url, options) => {
    request = JSON.parse(options.body);
    return { ok: true, json: async () => ({ ok: true }) };
  });
  assert.equal(request.name, "Alex Exemple");
  assert.equal(request.email, "alex@example.test");
  assert.equal(request.action, "request-code");
  await assert.rejects(requestAccountCode("", { name: "A", email: "bad" }), /nom/);
  await assert.rejects(requestAccountCode("", { name: "Alex", email: "bad" }), /adresse e-mail/);
});

test("requires a configured account service and reports server failures", async () => {
  await assert.rejects(
    requestAccountCode("", { name: "Alex Exemple", email: "alex@example.test" }),
    /pas encore configurée/,
  );
  await assert.rejects(
    requestAccountCode("https://example.test", {
      name: "Alex Exemple",
      email: "alex@example.test",
    }, async () => ({ ok: false, status: 503, json: async () => ({ ok: false, error: "Indisponible" }) })),
    /Indisponible/,
  );
});

test("validates a six-digit one-time code and returns verified profile", async () => {
  await assert.rejects(
    verifyAccountCode("https://example.test", { email: "alex@example.test", code: "123" }),
    /6 chiffres/,
  );
  const result = await verifyAccountCode("https://example.test", {
    email: "alex@example.test",
    code: " 123456 ",
  }, async (_url, options) => {
    assert.deepEqual(JSON.parse(options.body), {
      action: "verify-code",
      email: "alex@example.test",
      code: "123456",
    });
    return {
      ok: true,
      json: async () => ({
        ok: true,
        account: { name: "Alex", email: "alex@example.test", sessionToken: "signed-session-token" },
      }),
    };
  });
  assert.equal(result.account.email, "alex@example.test");
  assert.equal(result.account.sessionToken, "signed-session-token");
});
