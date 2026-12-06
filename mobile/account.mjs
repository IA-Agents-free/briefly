async function postAccountRequest(apiUrl, payload, fetchImpl) {
  if (!apiUrl) {
    throw new Error("L’inscription n’est pas encore configurée. L’administrateur doit déployer le service Google Sheets.");
  }

  let response;
  try {
    response = await fetchImpl(apiUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Impossible de joindre le service de compte. Vérifiez la connexion Internet.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Le service de compte a renvoyé une réponse illisible.");
  }

  if (!response.ok || !result?.ok) {
    throw new Error(result?.error || `Le service de compte a répondu avec le code ${response.status}.`);
  }
  return result;
}

export async function requestAccountCode(apiUrl, { name, email }, fetchImpl = fetch) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (cleanName.length < 2) throw new Error("Saisissez votre prénom et votre nom.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Saisissez une adresse e-mail valide.");
  }
  return postAccountRequest(apiUrl, {
    action: "request-code",
    name: cleanName,
    email: cleanEmail,
  }, fetchImpl);
}

export async function verifyAccountCode(apiUrl, { email, code }, fetchImpl = fetch) {
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const cleanCode = typeof code === "string" ? code.replace(/\s/g, "") : "";
  if (!/^\d{6}$/.test(cleanCode)) throw new Error("Saisissez le code à 6 chiffres reçu par e-mail.");
  return postAccountRequest(apiUrl, {
    action: "verify-code",
    email: cleanEmail,
    code: cleanCode,
  }, fetchImpl);
}
