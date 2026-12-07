import { resources } from "@meeteora/db";
import { and, eq } from "drizzle-orm";
import type { DatabaseExecutor } from "../database/database";

const FALLBACK_TIME_ZONE = "UTC";

export async function resourceTimeZone(
  executor: DatabaseExecutor,
  organizationId: string,
  resourceId: string,
): Promise<string> {
  const [row] = await executor
    .select({ timeZone: resources.timeZone })
    .from(resources)
    .where(
      and(
        eq(resources.id, resourceId),
        eq(resources.organizationId, organizationId),
      ),
    );
  return row?.timeZone ?? FALLBACK_TIME_ZONE;
}
