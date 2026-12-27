import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { user } from "@/schema/auth-schema";

export const db = drizzle();
export const userId = "user-a";

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
}, 60_000);

beforeEach(async () => {
  // The app tables reference user.id with ON DELETE CASCADE.
  await db.delete(user);
  await db.insert(user).values({ id: userId, name: "Alice", email: "alice@example.com" });
});

afterAll(() => db.$client.close());
