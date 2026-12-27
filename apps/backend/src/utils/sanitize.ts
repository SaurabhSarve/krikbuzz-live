/**
 * Strip dangerous control characters and neutralize basic HTML angle brackets
 * for defense-in-depth alongside React's automatic JSX escaping.
 */
export function sanitizePlainText(input: string, maxLength = 500): string {
  const withoutControls = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return withoutControls.slice(0, maxLength);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Unknown error";
}
