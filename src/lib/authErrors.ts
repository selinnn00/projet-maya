// Turns Supabase Auth errors into French messages for the login screen.
// Kept free of the Supabase client so it can be unit tested.

import { translated } from "./i18n";

export type AuthErrorLike = {
  code?: string;
  status?: number;
};

export const LOGIN_MESSAGES = translated({
  notInvited: "Cet e-mail ne fait pas partie de la liste des invités.",
  invalidEmail: "Cette adresse e-mail n'est pas valide.",
  tooManyRequests: "Trop de demandes. Réessaie dans quelques minutes.",
  wrongCode: "Code incorrect ou expiré.",
  sendFailed: "Impossible d'envoyer le code. Réessaie.",
  verifyFailed: "Impossible de vérifier le code. Réessaie.",
});

/** Message for a failed "send me a code" request. */
export function sendCodeErrorMessage(error: AuthErrorLike): string {
  // Sign-ups are disabled: an unknown email cannot receive a code.
  if (error.code === "otp_disabled" || error.code === "signup_disabled" || error.code === "user_not_found") {
    return LOGIN_MESSAGES.notInvited;
  }
  if (error.code === "email_address_invalid" || error.code === "validation_failed") {
    return LOGIN_MESSAGES.invalidEmail;
  }
  if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
    return LOGIN_MESSAGES.tooManyRequests;
  }
  return LOGIN_MESSAGES.sendFailed;
}

/** Message for a failed code verification. */
export function verifyCodeErrorMessage(error: AuthErrorLike): string {
  if (error.code === "otp_expired" || error.status === 403) {
    return LOGIN_MESSAGES.wrongCode;
  }
  if (error.status === 429 || error.code === "over_request_rate_limit") {
    return LOGIN_MESSAGES.tooManyRequests;
  }
  return LOGIN_MESSAGES.verifyFailed;
}
