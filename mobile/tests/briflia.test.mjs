import test from "node:test";
import assert from "node:assert/strict";
import { askBriflia } from "../briflia.mjs";

test("sends a bounded article context, conversation history, and question", async () => {
  let request;
  const answer = await askBriflia("https://example.test/account", {
    token: "x".repeat(40),
    article: {
      title: "  Article du jour ",
      summary: "Résumé de l’article",
      source: "Euronews",
      publishedAt: "Aujourd’hui",
    },
    history: [{ role: "assistant", content: "Bonjour" }, { role: "system", content: "ignored" }],
    question: "  Que s’est-il passé ? ",
  }, async (_url, options) => {
    request = JSON.parse(options.body);
    return { ok: true, json: async () => ({ ok: true, answer: "  Voici le résumé.  " }) };
  });

  assert.equal(answer, "Voici le résumé.");
  assert.deepEqual(request.article, {
    title: "Article du jour",
    summary: "Résumé de l’article",
    source: "Euronews",
    publishedAt: "Aujourd’hui",
  });
  assert.deepEqual(request.history, [{ role: "assistant", content: "Bonjour" }]);
  assert.equal(request.question, "Que s’est-il passé ?");
  assert.equal(request.action, "ask-briflia");
});

test("requires a valid session, article and question", async () => {
  const article = { title: "Article" };
  await assert.rejects(askBriflia("https://example.test", { token: "", article, question: "Pourquoi ?" }), /session n’est plus valide/);
  await assert.rejects(askBriflia("https://example.test", { token: "x".repeat(40), article: null, question: "Pourquoi ?" }), /Sélectionnez un article/);
  await assert.rejects(askBriflia("https://example.test", { token: "x".repeat(40), article, question: "  " }), /Écrivez votre question/);
  await assert.rejects(askBriflia("https://example.test", { token: "x".repeat(40), article, question: "x".repeat(1001) }), /trop longue/);
});

test("reports missing configuration and network failures clearly", async () => {
  const args = { token: "x".repeat(40), article: { title: "Article" }, question: "Pourquoi ?" };
  await assert.rejects(askBriflia("", args), /pas encore configurée/);
  await assert.rejects(
    askBriflia("https://example.test", args, async () => { throw new Error("offline"); }),
    /momentanément injoignable/,
  );
});

test("reports provider errors and malformed responses", async () => {
  const args = { token: "x".repeat(40), article: { title: "Article" }, question: "Pourquoi ?" };
  await assert.rejects(
    askBriflia("https://example.test", args, async () => ({
      ok: true,
      json: async () => ({ ok: false, error: "Service indisponible" }),
    })),
    /Service indisponible/,
  );
  await assert.rejects(
    askBriflia("https://example.test", args, async () => ({
      ok: true,
      json: async () => ({ ok: true }),
    })),
    /n’a pas renvoyé de réponse/,
  );
});
