import { assertEquals } from "@std/assert";
import { createRateLimit } from "./rate-limit.ts";

Deno.test("independent quotas report retry seconds and reopen at the window boundary", () => {
  const retryAfter = createRateLimit(2, 60_000);
  assertEquals(retryAfter("first", 0), 0);
  assertEquals(retryAfter("first", 1), 0);
  assertEquals(retryAfter("first", 2), 60);
  assertEquals(retryAfter("second", 3), 0);
  assertEquals(retryAfter("first", 59_999), 1);
  assertEquals(retryAfter("first", 60_000), 0);
});
