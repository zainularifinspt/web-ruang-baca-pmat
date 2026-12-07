export async function embedQuestion(
  query: string,
): Promise<number[] | undefined> {
  const endpoint = process.env.READER_EMBEDDING_URL?.trim();
  if (!endpoint) return undefined;
  if (
    process.env.VERCEL &&
    /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::|\/|$)/i.test(endpoint)
  ) {
    return undefined;
  }
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.READER_EMBEDDING_KEY
          ? { Authorization: `Bearer ${process.env.READER_EMBEDDING_KEY}` }
          : {}),
      },
      body: JSON.stringify({ texts: [`query: ${query}`] }),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return undefined;
    const value = await response.json();
    const vector = value.embeddings?.[0];
    return Array.isArray(vector) &&
      vector.length === 384 &&
      vector.every(Number.isFinite)
      ? vector
      : undefined;
  } catch {
    return undefined;
  }
}
