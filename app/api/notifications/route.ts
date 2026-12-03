import { type NextRequest, NextResponse } from "next/server";
import {
  listNotifications,
  markAllAsRead,
} from "@/features/notifications/route";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const result = await listNotifications({
    rawLimit: request.nextUrl.searchParams.get("limit"),
    rawOffset: request.nextUrl.searchParams.get("offset"),
  });
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "invalid-input",
          message: "Request body must be valid JSON.",
        },
      },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !("action" in body) ||
    body.action !== "mark-all-read"
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "invalid-input",
          message: "Use action: mark-all-read.",
        },
      },
      { status: 400 }
    );
  }

  const result = await markAllAsRead();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(): Promise<NextResponse> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message: "Notifications are created by the server in response to events.",
      },
    },
    { status: 405, headers: { Allow: "GET, PATCH" } }
  );
}

export async function DELETE(): Promise<NextResponse> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "invalid-data",
        message: "Notification deletion is not supported.",
      },
    },
    { status: 405, headers: { Allow: "GET, PATCH" } }
  );
}
