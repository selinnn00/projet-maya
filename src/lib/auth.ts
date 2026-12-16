import { sendCodeErrorMessage, verifyCodeErrorMessage } from "./authErrors";
import { supabase } from "./supabase";

/** Length of the code sent by email (Supabase: Auth > Email OTP length). */
export const LOGIN_CODE_LENGTH = 6;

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

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
