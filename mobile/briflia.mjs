async function postBrifliaRequest(apiUrl, payload, fetchImpl) {
  if (!apiUrl) {
    throw new Error("Briflia n’est pas encore configurée. L’administrateur doit configurer le service IA dans Apps Script.");
  }

  let response;
  try {
    response = await fetchImpl(apiUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ask-briflia", ...payload }),
    });
  } catch {
    throw new Error("Briflia est momentanément injoignable. Vérifiez votre connexion.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Briflia a renvoyé une réponse illisible.");
  }

  if (!response.ok || !result?.ok) {
    throw new Error(result?.error || "Briflia n’a pas pu répondre. Réessayez.");
  }
  if (typeof result.answer !== "string" || !result.answer.trim()) {
    throw new Error("Briflia n’a pas renvoyé de réponse.");
  }
  return result.answer.trim();
}

export async function askBriflia(apiUrl, {
  token,
  article,
  history = [],
  question,
}, fetchImpl = fetch) {
  if (typeof token !== "string" || token.length < 20) {
    throw new Error("Votre session n’est plus valide. Déconnectez-vous puis reconnectez-vous.");
  }
  if (!article || typeof article.title !== "string" || !article.title.trim()) {
    throw new Error("Sélectionnez un article avant de poser une question.");
  }
  const cleanQuestion = typeof question === "string" ? question.trim() : "";
  if (!cleanQuestion) throw new Error("Écrivez votre question pour Briflia.");
  if (cleanQuestion.length > 1000) throw new Error("Votre question est trop longue (maximum 1 000 caractères).");

  const cleanHistory = Array.isArray(history)
    ? history.slice(-8).filter((message) =>
      (message?.role === "user" || message?.role === "assistant")
      && typeof message.content === "string"
      && message.content.trim(),
    ).map(({ role, content }) => ({ role, content: content.trim().slice(0, 1000) }))
    : [];

  return postBrifliaRequest(apiUrl, {
    token,
    article: {
      title: article.title.trim().slice(0, 400),
      summary: typeof article.summary === "string" ? article.summary.trim().slice(0, 1600) : "",
      source: typeof article.source === "string" ? article.source.trim().slice(0, 100) : "Euronews",
      publishedAt: typeof article.publishedAt === "string" ? article.publishedAt.trim().slice(0, 100) : "",
    },
    history: cleanHistory,
    question: cleanQuestion,
  }, fetchImpl);
}
