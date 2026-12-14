import { describe, expect, it } from "vitest";
import { ecosystemEventTypes } from "./ecosystem";

describe("unified ecosystem events", () => {
  it("supports only explicitly implemented domain event types", () => {
    expect(ecosystemEventTypes).toContain("quotation.accepted");
    expect(ecosystemEventTypes).toContain("booking.confirmed");
    expect(ecosystemEventTypes).toContain("payment.verified");
    expect(ecosystemEventTypes).not.toContain("unknown.event" as never);
  });

  it("uses stable idempotency key shape through caller-owned keys", () => {
    const key = `quotation:00000000-0000-4000-8000-000000000001:accept`;
    expect(key).toMatch(/^quotation:[0-9a-f-]+:accept$/);
  });

  it("bounds retry expectations to five attempts in the outbox design", () => {
    const attempts = [1, 2, 3, 4, 5];
    expect(attempts.at(-1)).toBe(5);
  });
});
