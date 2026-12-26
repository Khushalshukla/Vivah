export const INVITATION_TOKEN_KEY = "vivah_invitation_token";
export const ACCESS_TIMEOUT_MS = 15000;

export class AccessTimeoutError extends Error {
  constructor() {
    super("Connection timed out. Please try again.");
    this.name = "AccessTimeoutError";
  }
}

export function withAccessTimeout<T>(operation: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new AccessTimeoutError()), ACCESS_TIMEOUT_MS);
    Promise.resolve(operation).then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); }
    );
  });
}

export function hasPendingInvitation(): boolean {
  try {
    const token = sessionStorage.getItem(INVITATION_TOKEN_KEY);
    return !!token && /^[0-9a-f]{64}$/.test(token);
  } catch {
    return false;
  }
}

export function readOAuthError(): string | null {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const code = query.get("error_code") || hash.get("error_code");
  const hasError = code || query.get("error") || hash.get("error") ||
    query.get("error_description") || hash.get("error_description");
  if (!hasError) return null;
  return code && /^[a-z0-9_]{1,80}$/.test(code) ? code : "authentication_failed";
}

export function friendlyOAuthError(code: string): string {
  switch (code) {
    case "bad_oauth_state":
    case "bad_oauth_callback":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_code_verifier":
      return "Your sign-in request expired or could not be verified. Please start sign-in again.";
    case "access_denied":
    case "user_cancelled":
      return "Sign-in was cancelled or not authorized. Please try again.";
    case "otp_expired":
      return "This verification link has expired. Please request a new link.";
    default:
      return "We couldn't complete your sign-in. Please return to login and try again.";
  }
}
