import { summarize } from "@/content/model";
import { getCase } from "@/server/catalog";
import { apiError, AppError } from "@/server/security";
import { caseSettings } from "@/server/economy";
import { totalCredits } from "@/lib/adventure";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const item = await getCase(slug);
    if (!item) throw new AppError("Case not found.", 404);
    const settings = await caseSettings(slug, item.definition.tier);
    return Response.json({ ...summarize(item.definition), minutes: settings.minutes, size: settings.size,
      credits: totalCredits(settings), opening: item.definition.opening });
  } catch (error) { return apiError(error); }
}
