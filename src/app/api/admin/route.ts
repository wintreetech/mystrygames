import { requireUser } from "@/server/identity";
import { adminAction, adminInput } from "@/server/admin";
import { apiError, jsonBody, limit, verifyOrigin } from "@/server/security";
import { database } from "@/server/db";

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    const user = await requireUser(true);
    await limit(`administration:${user.id}`, 120, 60);
    return Response.json(await adminAction(user.id, adminInput.parse(await jsonBody(request, 950000))));
  } catch (error) { return apiError(error); }
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(true);
    const currency = new URL(request.url).searchParams.get("currency");
    const db = database();
    const rows = await db.order.findMany({ where: currency === "USD" || currency === "EUR" ? { currency } : {},
      select: { id: true, status: true, currency: true, subtotal: true, tax: true, total: true, createdAt: true },
      orderBy: { createdAt: "desc" }, take: 5000 });
    await db.auditLog.create({ data: { actorId: user.id, action: "order.export", target: currency === "USD" || currency === "EUR" ? currency : "all" } });
    const csv = ["Order,Status,Currency,Subtotal minor units,Tax minor units,Total minor units,Created",
      ...rows.map(item => [item.id, item.status, item.currency, item.subtotal, item.tax, item.total, item.createdAt.toISOString()].join(","))].join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mysteryvault-orders.csv"', "Cache-Control": "private, no-store" } });
  } catch (error) { return apiError(error); }
}
