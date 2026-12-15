import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerClient: vi.fn(async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
    rpc: mocks.rpc,
  })),
}));

import { createMessagingConversation, listMessagingMessages } from "./messaging-service";

function makeQuery(result: { data: unknown; error: null }) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(async () => result),
    insert: vi.fn(() => query),
    single: vi.fn(async () => result),
    then: (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

describe("createMessagingConversation contextual access", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects a project conversation that includes a non-member before inserting", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const projectQuery = makeQuery({
      data: { owner_id: "00000000-0000-4000-8000-000000000002" },
      error: null,
    });
    const membersQuery = makeQuery({
      data: [{ user_id: userId }],
      error: null,
    });
    mocks.getUser.mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "projects") return projectQuery;
      if (table === "project_members") return membersQuery;
      return makeQuery({ data: null, error: null });
    });

    const result = await createMessagingConversation({
      kind: "group",
      title: "Project room",
      participantIds: ["00000000-0000-4000-8000-000000000003"],
      contextType: "project",
      contextId: "00000000-0000-4000-8000-000000000004",
    });

    expect(result).toMatchObject({
      ok: false,
      code: "forbidden",
    });
    expect(mocks.from).not.toHaveBeenCalledWith("conversations");
  });

  it("reports membership-check failures as database errors", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    mocks.getUser.mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "PGRST000" },
    });

    const result = await listMessagingMessages(
      "00000000-0000-4000-8000-000000000002"
    );

    expect(result).toMatchObject({
      ok: false,
      code: "database-error",
    });
    expect(mocks.from).not.toHaveBeenCalledWith("messages");
  });
});
