import { isAdmin } from "@/lib/admin-auth";
import { catalogRequest } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request.headers.get("cookie")))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { const response = await catalogRequest("/admin/orders"); return NextResponse.json(await response.json(), { status: response.status }); }
  catch { return NextResponse.json({ error: "Unable to load orders." }, { status: 503 }); }
}
