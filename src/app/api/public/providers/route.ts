import { connection } from "next/server";
import { publicProviders } from "@/server/services/public-games";

/** Game providers: [{ id, name, image, order }]. Public and read-only, for marketing. */
export async function GET() {
  await connection();
  const data = await publicProviders();
  return Response.json({ data }, { headers: { "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
}
