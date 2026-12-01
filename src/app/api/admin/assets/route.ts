import { requireUser } from "@/server/identity";
import { apiError, AppError, limit, verifyOrigin } from "@/server/security";
import { uploadImage } from "@/server/storage";
import { database } from "@/server/db";

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    const actor = await requireUser(true);
    await limit(`asset:${actor.id}`, 18, 60);
    const kind = new URL(request.url).searchParams.get("kind");
    if (kind !== "cover" && kind !== "exhibit") throw new AppError("Select a supported asset type.");
    const key = await uploadImage(request, kind);
    await database().auditLog.create({ data: { actorId: actor.id, action: `asset.upload.${kind}`, target: key } });
    return Response.json({ key });
  } catch (error) { return apiError(error); }
}
