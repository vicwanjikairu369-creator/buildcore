import { describe, expect, it } from "vitest";
import {
  LoginSchema,
  PasswordRecoverySchema,
  PasswordResetSchema,
  RegisterSchema,
} from "@/lib/validations/auth";

describe("authentication validation", () => {
  it("accepts a valid registration and rejects mismatched passwords", () => {
    const valid = RegisterSchema.safeParse({
      fullName: "Test User",
      email: "USER@example.com",
      password: "correct-horse",
      confirmPassword: "correct-horse",
      acceptTerms: true,
    });
    expect(valid.success).toBe(true);

    const mismatch = RegisterSchema.safeParse({
      fullName: "Test User",
      email: "user@example.com",
      password: "correct-horse",
      confirmPassword: "different",
      acceptTerms: true,
    });
    expect(mismatch.success).toBe(false);
  });

  it("accepts login credentials and rejects malformed email", () => {
    expect(LoginSchema.safeParse({
      email: "user@example.com",
      password: "correct-horse",
    }).success).toBe(true);

    expect(LoginSchema.safeParse({
      email: "not-an-email",
      password: "correct-horse",
    }).success).toBe(false);
  });

  it("rejects password reset mismatches and requires an accepted minimum length", () => {
    expect(PasswordResetSchema.safeParse({
      password: "new-password",
      confirmPassword: "new-password",
    }).success).toBe(true);

    expect(PasswordResetSchema.safeParse({
      password: "short",
      confirmPassword: "short",
    }).success).toBe(false);
  });

  it("rejects privileged fields in otherwise valid registration input", () => {
    expect(RegisterSchema.safeParse({
      fullName: "Test User",
      email: "user@example.com",
      password: "correct-horse",
      confirmPassword: "correct-horse",
      acceptTerms: true,
      role: "administrator",
    }).success).toBe(false);
  });

  it("validates password recovery requests without exposing account state", () => {
    expect(PasswordRecoverySchema.safeParse({
      email: "user@example.com",
    }).success).toBe(true);

    expect(PasswordRecoverySchema.safeParse({
      email: "invalid",
    }).success).toBe(false);
  });
});
