import { z } from "zod";
import { exhibitImage } from "@/server/game";
import { currentUser } from "@/server/identity";
import { apiError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";
import { assetResponse } from "@/server/storage";

const input = z.object({ id: z.string().max(100), token: z.string().max(95000).optional() });
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    verifyOrigin(request);
    const user = await currentUser();
    await limit(`exhibit-image:${user?.id ?? clientKey(request.headers)}`, 80, 60);
    const { slug } = await params;
    const body = input.parse(await jsonBody(request, 110000));
    return await assetResponse("exhibit", await exhibitImage(slug, body.id, user?.id, body.token));
  } catch (error) { return apiError(error); }
}
