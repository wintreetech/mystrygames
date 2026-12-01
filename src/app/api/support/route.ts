import { hasDatabase } from "@/server/config";
import { currentUser } from "@/server/identity";
import { supportAction, supportInput } from "@/server/support";
import { apiError, AppError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    if (!hasDatabase()) throw new AppError("Support ticketing is temporarily unavailable.", 503);
    const user = await currentUser();
    await limit(`support:${user?.id ?? clientKey(request.headers)}`, user ? 15 : 20, 900);
    return Response.json(await supportAction(supportInput.parse(await jsonBody(request, 8000)), user));
  } catch (error) { return apiError(error); }
}
