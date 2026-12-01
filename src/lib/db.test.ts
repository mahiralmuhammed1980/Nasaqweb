import { describe, expect, it } from "vitest";
import { withStrictSsl } from "./db";

describe("withStrictSsl", () => {
  it("يرفع require وprefer وverify-ca إلى verify-full", () => {
    for (const mode of ["require", "prefer", "verify-ca"])
      expect(withStrictSsl(`postgres://u:p@h/db?sslmode=${mode}`)).toBe(
        "postgres://u:p@h/db?sslmode=verify-full",
      );
  });
  it("يحافظ على باقي المعاملات", () => {
    expect(withStrictSsl("postgres://h/db?a=1&sslmode=require&b=2")).toBe(
      "postgres://h/db?a=1&sslmode=verify-full&b=2",
    );
  });
  it("لا يغيّر verify-full ولا الروابط بلا sslmode ولا undefined", () => {
    expect(withStrictSsl("postgres://h/db?sslmode=verify-full")).toBe(
      "postgres://h/db?sslmode=verify-full",
    );
    expect(withStrictSsl("postgres://localhost/db")).toBe(
      "postgres://localhost/db",
    );
    expect(withStrictSsl(undefined)).toBeUndefined();
  });
});
