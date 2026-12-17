/**
 * The letters on the account button: the first of the first and last words of
 * the name, or the address's first letter when there is no name.
 */
export function initials(name: string, email: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const first = words[0];
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const letters = [first, last]
    .map((word) => (word ? Array.from(word)[0] : ''))
    .join('')
    .toLocaleUpperCase();
  if (letters) return letters;
  return (Array.from(email.trim())[0] ?? '?').toLocaleUpperCase();
}
