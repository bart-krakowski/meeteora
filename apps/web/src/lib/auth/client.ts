import { sentinelClient } from "@better-auth/infra/client";
import { organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [sentinelClient(), organizationClient()],
});
