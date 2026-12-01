import { z } from "zod";
import { gameInput } from "@/features/game/engine";
import { currentUser } from "@/server/identity";
import { runGame } from "@/server/game";
import { apiError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";

const bodySchema = z.object({ action: gameInput, token: z.string().max(95000).optional() });

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    verifyOrigin(request);
    const user = await currentUser();
    await limit(`game:${user?.id ?? clientKey(request.headers)}`, user ? 180 : 420, 60);
    const { slug } = await context.params;
    const { action, token } = bodySchema.parse(await jsonBody(request, 155000));
    return Response.json(await runGame(slug, user?.id, action, token), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiError(error); }
}
