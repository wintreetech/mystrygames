import { accountReady } from "@/server/config";
import { accountInput, processAccount } from "@/server/registration";
import { AppError, apiError, clientKey, jsonBody, limit, verifyOrigin } from "@/server/security";

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    if (!accountReady()) throw new AppError("Account services are unavailable until the database is configured.", 503);
    await limit(`account:ip:${clientKey(request.headers)}`, 35, 900);
    const input = accountInput.parse(await jsonBody(request, 4096));
    if ("email" in input) await limit(`account:${input.action}:${input.email}`, 6, 900);
    return Response.json(await processAccount(input));
  } catch (error) { return apiError(error); }
}
