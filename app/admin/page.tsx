import { requireAdmin } from "@/lib/auth";
import AdminOverview from "./AdminOverview";

export default async function AdminIndex() {
  await requireAdmin();
  return <AdminOverview />;
}
