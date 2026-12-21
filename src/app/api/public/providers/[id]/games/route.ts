import { connection } from "next/server";
import { publicGames } from "@/server/services/public-games";

/** One provider's games: [{ id, name, image, order }]. Public and read-only, for marketing. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const data = await publicGames(id);
  if (!data) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json({ data }, { headers: { "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
}
