import { RpcException } from "@nestjs/microservices";
import type { RpcError } from "@meeteora/contracts";
import { organizations } from "@meeteora/db";
import { eq } from "drizzle-orm";
import type { DatabaseExecutor } from "../database/database";

export async function organizationTimeZone(
  executor: DatabaseExecutor,
  organizationId: string,
): Promise<string> {
  const [row] = await executor
    .select({ timeZone: organizations.timeZone })
    .from(organizations)
    .where(eq(organizations.id, organizationId));
  if (!row) {
    throw new RpcException({
      status: 404,
      message: "Organization not found",
    } satisfies RpcError);
  }
  return row.timeZone;
}
