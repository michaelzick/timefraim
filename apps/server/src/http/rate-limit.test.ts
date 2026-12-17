import Fastify from "fastify";
import { expect, it } from "vitest";
import { registerRateLimit } from "./rate-limit.ts";

it("limits requests before the handler and ignores untrusted forwarding headers", async () => {
  const app = Fastify();
  try {
    await registerRateLimit(app, 1);
    let calls = 0;
    app.post("/api/write", async () => ++calls);
    const send = (remoteAddress: string, forwarded: string) => app.inject({
      method: "POST", url: "/api/write", remoteAddress,
      headers: { "x-forwarded-for": forwarded },
    });

    expect((await send("192.0.2.1", "192.0.2.10")).statusCode).toBe(200);
    const blocked = await send("192.0.2.1", "192.0.2.11");
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
    expect(blocked.json()).toMatchObject({ code: "rate_limited", requestId: expect.any(String) });
    expect(calls).toBe(1);
    expect((await send("192.0.2.2", "192.0.2.10")).statusCode).toBe(200);
  } finally {
    await app.close();
  }
});
