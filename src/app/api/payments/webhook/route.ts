import { handleWebhook } from "@/server/payments";
import { apiError } from "@/server/security";

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) return Response.json({ error: "Missing signature." }, { status: 400 });
    const body = await request.text();
    if (body.length > 350000) return Response.json({ error: "Event too large." }, { status: 413 });
    await handleWebhook(body, signature);
    return Response.json({ received: true });
  } catch (error) { return apiError(error); }
}
