import { describe, expect, it } from "vitest";
import { LOGIN_MESSAGES, sendCodeErrorMessage, verifyCodeErrorMessage } from "../../src/lib/authErrors";

describe("sendCodeErrorMessage", () => {
  it.each([
    [{ code: "otp_disabled", status: 422 }, LOGIN_MESSAGES.notInvited],
    [{ code: "signup_disabled", status: 422 }, LOGIN_MESSAGES.notInvited],
    [{ code: "email_address_invalid", status: 400 }, LOGIN_MESSAGES.invalidEmail],
    [{ code: "over_email_send_rate_limit", status: 429 }, LOGIN_MESSAGES.tooManyRequests],
    [{ status: 429 }, LOGIN_MESSAGES.tooManyRequests],
    [{ code: "unexpected_failure", status: 500 }, LOGIN_MESSAGES.sendFailed],
    [{}, LOGIN_MESSAGES.sendFailed],
  ])("maps %o to a French message", (error, message) => {
    expect(sendCodeErrorMessage(error)).toBe(message);
  });
});

describe("verifyCodeErrorMessage", () => {
  it.each([
    [{ code: "otp_expired", status: 403 }, LOGIN_MESSAGES.wrongCode],
    [{ status: 403 }, LOGIN_MESSAGES.wrongCode],
    [{ code: "over_request_rate_limit", status: 429 }, LOGIN_MESSAGES.tooManyRequests],
    [{ code: "unexpected_failure", status: 500 }, LOGIN_MESSAGES.verifyFailed],
  ])("maps %o to a French message", (error, message) => {
    expect(verifyCodeErrorMessage(error)).toBe(message);
  });
});
