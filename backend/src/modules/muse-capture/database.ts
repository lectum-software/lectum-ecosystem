import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/external/generated/prisma/client";
import { env } from "@/main/server/environment";

// Isolated pool for integration projections: Prisma's timestamptz normalization
// must not depend on the database server's session timezone.
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: env.DATABASE_URL,
    options: "-c timezone=UTC -c statement_timeout=10000 -c lock_timeout=3000",
    max: 4,
  }),
});
export default prisma;
