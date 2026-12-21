import { sendCodeErrorMessage, verifyCodeErrorMessage } from "./authErrors";
import { FIRST_NAME_MESSAGES, normalizeFirstName } from "./firstName";
import { setLanguage, t, type Language } from "./i18n";
import { supabase } from "./supabase";

/** Length of the code sent by email (Supabase: Auth > Email OTP length). */
export const LOGIN_CODE_LENGTH = 8;

/**
 * Emails a one-time login code. Only invited users get one (sign-ups are off).
 * Returns null on success, or a French error message.
 */
export async function sendLoginCode(email: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: false },
  });
  return error ? sendCodeErrorMessage(error) : null;
}

/**
 * Checks the code typed by the user and opens a session.
 * Returns null on success, or a French error message.
 */
export async function verifyLoginCode(email: string, code: string): Promise<string | null> {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: "email",
  });
  return error ? verifyCodeErrorMessage(error) : null;
}

/**
 * Saves the first name in the user's own metadata.
 * Returns null on success, or a French error message.
 */
export async function saveFirstName(input: string): Promise<string | null> {
  const firstName = normalizeFirstName(input);
  if (!firstName) return FIRST_NAME_MESSAGES.empty;
  const { data, error } = await supabase.auth.updateUser({ data: { first_name: firstName } });
  if (error) return FIRST_NAME_MESSAGES.saveFailed;

  // Copy it to member rows so other members see it ("✓ Maman"). RLS lets each
  // member update only their own first_name; no row yet (not a member) is fine.
  const { error: memberError } = await supabase
    .from("member")
    .update({ first_name: firstName })
    .eq("user_id", data.user.id);
  return memberError ? FIRST_NAME_MESSAGES.saveFailed : null;
}

/**
 * Switches the app to this language at once, and saves it in the user's own metadata
 * so it follows them on every phone. Returns null on success, or an error message.
 */
export async function saveLanguage(language: Language): Promise<string | null> {
  setLanguage(language);
  const { error } = await supabase.auth.updateUser({ data: { language } });
  return error ? t("Impossible d'enregistrer. Réessaie.") : null;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
