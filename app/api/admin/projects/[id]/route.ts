import { isAdmin } from "@/lib/admin-auth";
import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, { params }: RouteContext) {
  if (!(await isAdmin(request.headers.get("cookie")))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const response = await catalogRequest(`/admin/projects/${encodeURIComponent(id)}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: await request.text(),
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ error: "Unable to update the project." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  if (!(await isAdmin(request.headers.get("cookie")))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const response = await catalogRequest(`/admin/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ error: "Unable to delete the project." }, { status: 503 });
  }
}
