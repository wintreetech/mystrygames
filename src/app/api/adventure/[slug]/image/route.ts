import { z } from "zod";
import { adventureExhibit } from "@/server/adventure";
import { currentUser } from "@/server/identity";
import { apiError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";
import { assetResponse } from "@/server/storage";
import { bundledExhibitResponse } from "@/server/exhibit-art";

const input = z.object({ id: z.string().max(100), token: z.string().max(18000).optional() });
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    verifyOrigin(request);
    const user = await currentUser();
    await limit(`adventure-image:${user?.id ?? clientKey(request.headers)}`, 80, 60);
    const { slug } = await params;
    const { id, token } = input.parse(await jsonBody(request, 24000));
    const image = await adventureExhibit(slug, id, user?.id, token);
    return image.kind === "stored" ? await assetResponse("exhibit", image.key) : await bundledExhibitResponse(image.key);
  } catch (error) { return apiError(error); }
}
