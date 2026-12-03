import { NextResponse } from "next/server";
import { markAsRead } from "@/features/notifications/route";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ notificationId: string }> }
): Promise<NextResponse> {
  const { notificationId } = await context.params;
  const result = await markAsRead({ notificationId });
  return NextResponse.json(result.body, { status: result.status });
}
