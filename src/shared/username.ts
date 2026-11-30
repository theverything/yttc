/** Lowercase, trimmed form used for storage keys and comparisons. */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** Letters, digits, `_` and `-`, 3–25 characters (already normalized). */
export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_-]{3,25}$/.test(username);
}
