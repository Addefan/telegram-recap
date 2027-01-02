// Only errors raised from our own localized messages may be shown verbatim.
export function recapError(lang, ru, en) {
  return Object.assign(new Error(lang === "en" ? en : ru), { recap: true });
}

// Strip ASCII control characters and directional overrides from exported fields.
const unsafeCharacters = /(?=\p{ASCII})\p{Control}|[\u202a-\u202e\u2066-\u2069]/gu;

export const clean = (value) =>
  typeof value === "string"
    ? value.replace(unsafeCharacters, " ").replace(/\s+/gu, " ").trim()
    : "";

export const token = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) ? String(value) : clean(value);

export const numeric = (value) =>
  typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
