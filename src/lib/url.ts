/** Returnează URL-ul doar dacă e http(s); altfel null (blochează javascript:, data: etc.). */
export function safeHttpUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
