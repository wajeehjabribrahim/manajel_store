/**
 * Single source of truth for the account password policy, imported by both the
 * registration form and the register API so the two can never disagree. The
 * API is still the real gate — the client checks are only for fast feedback.
 *
 * Existing accounts keep their old (possibly 6-char) passwords; this only
 * governs new registrations and password changes.
 */
export const PASSWORD_MIN_LENGTH = 8;

export type PasswordRuleKey = "minLength" | "letter" | "digit";

export const PASSWORD_RULES: { key: PasswordRuleKey; test: (p: string) => boolean }[] = [
  { key: "minLength", test: (p) => p.length >= PASSWORD_MIN_LENGTH },
  { key: "letter", test: (p) => /[A-Za-z؀-ۿ]/.test(p) },
  { key: "digit", test: (p) => /\d/.test(p) },
];

/** Returns the keys of every rule the password fails; empty means it passes. */
export function failedPasswordRules(password: string): PasswordRuleKey[] {
  return PASSWORD_RULES.filter((r) => !r.test(password)).map((r) => r.key);
}

export function isPasswordValid(password: string): boolean {
  return failedPasswordRules(password).length === 0;
}
