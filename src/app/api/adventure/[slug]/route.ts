import { z } from "zod";
import { adventureAction } from "@/features/game/adventure";
import { runAdventure } from "@/server/adventure";
import { currentUser } from "@/server/identity";
import { apiError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";

const input = z.object({ action: adventureAction, token: z.string().max(18000).optional() });
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    verifyOrigin(request);
    const user = await currentUser();
    await limit(`adventure:${user?.id ?? clientKey(request.headers)}`, 180, 60);
    const { slug } = await params;
    const data = input.parse(await jsonBody(request, 24000));
    return Response.json(await runAdventure(slug, user?.id, data.action, data.token));
  } catch (error) { return apiError(error); }
}
