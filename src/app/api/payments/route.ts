import { z } from "zod";
import { requireUser } from "@/server/identity";
import { cancelOrder, checkoutInput, reconcileOrder, requestRefund, simulateOrder, startCheckout } from "@/server/payments";
import { apiError, jsonBody, limit, verifyOrigin } from "@/server/security";

const id = z.string().regex(/^[a-zA-Z0-9-]+$/).max(120);
const requestSchema = z.discriminatedUnion("action", [
  checkoutInput.extend({ action: z.literal("checkout") }),
  z.object({ action: z.literal("reconcile"), order: id }),
  z.object({ action: z.literal("cancel"), order: id }),
  z.object({ action: z.literal("simulate"), order: id, successful: z.boolean() }),
  z.object({ action: z.literal("refund"), order: id, reason: z.string().trim().min(10).max(2000) }),
]);

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    const user = await requireUser();
    await limit(`checkout:${user.id}`, 30, 60);
    const input = requestSchema.parse(await jsonBody(request));
    switch (input.action) {
      case "checkout": return Response.json(await startCheckout(user, input));
      case "simulate": return Response.json(await simulateOrder(input.order, user.id, input.successful));
      case "reconcile": await reconcileOrder(input.order, user.id); return Response.json({ message: "Order status refreshed." });
      case "cancel": await cancelOrder(input.order, user.id); return Response.json({ message: "Order cancelled." });
      case "refund": await requestRefund(input.order, user.id, input.reason); return Response.json({ message: "Refund request sent." });
    }
  } catch (error) { return apiError(error); }
}
