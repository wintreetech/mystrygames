import { assetResponse } from "@/server/storage";
import { apiError } from "@/server/security";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  try { return await assetResponse("cover", (await params).key); }
  catch (error) { return apiError(error); }
}
