import { listCases } from "@/server/catalog";
import { apiError } from "@/server/security";
import { totalCredits } from "@/lib/adventure";

export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams;
    const page = Math.min(1000, Math.max(1, Number.parseInt(query.get("page") ?? "", 10) || 1));
    const catalog = await listCases(true);
    const category = query.get("category");
    const cases = category ? catalog.filter(item => item.category === category) : catalog;
    return Response.json({ page, total: cases.length, cases: cases.slice((page - 1) * 24, page * 24).map(({ adventure, ...item }) => ({
      ...item, size: adventure.size, minutes: adventure.minutes, credits: totalCredits(adventure),
    })) });
  } catch (error) { return apiError(error); }
}
