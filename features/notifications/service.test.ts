import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerClient: vi.fn(async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  })),
}));

import { markNotificationRead } from "./service";

const notificationId = "00000000-0000-4000-8000-000000000001";
const sessionUserId = "00000000-0000-4000-8000-000000000002";

describe("markNotificationRead", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("scopes the update to the verified session user", async () => {
    const query = {
      update: mocks.update,
      eq: mocks.eq,
      select: mocks.select,
      maybeSingle: mocks.maybeSingle,
    };
    mocks.getUser.mockResolvedValue({
      data: { user: { id: sessionUserId } },
      error: null,
    });
    mocks.from.mockReturnValue(query);
    mocks.update.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.maybeSingle.mockResolvedValue({
      data: {
        id: notificationId,
        title: "New service enquiry",
        category: "enquiry",
        description: "A customer has sent you a service enquiry.",
        href: "/dashboard?enquiryRole=professional",
        related_entity_id: notificationId,
        read_at: "2026-12-01T10:00:00.000Z",
        created_at: "2026-12-01T09:00:00.000Z",
      },
      error: null,
    });

    const result = await markNotificationRead(notificationId);

    expect(result).toMatchObject({
      ok: true,
      notification: { id: notificationId, read: true },
    });
    expect(mocks.eq).toHaveBeenNthCalledWith(1, "id", notificationId);
    expect(mocks.eq).toHaveBeenNthCalledWith(2, "user_id", sessionUserId);
  });

  it("returns not-found when the owned-row query finds no notification", async () => {
    const query = {
      update: mocks.update,
      eq: mocks.eq,
      select: mocks.select,
      maybeSingle: mocks.maybeSingle,
    };
    mocks.getUser.mockResolvedValue({
      data: { user: { id: sessionUserId } },
      error: null,
    });
    mocks.from.mockReturnValue(query);
    mocks.update.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(markNotificationRead(notificationId)).resolves.toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(mocks.eq).toHaveBeenNthCalledWith(2, "user_id", sessionUserId);
  });
});
