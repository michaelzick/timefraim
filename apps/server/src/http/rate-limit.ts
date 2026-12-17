import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";

// Leave room for a planner refresh to fan out across several routes. Use the
// socket address, never a forwarded address supplied by the caller.
export async function registerRateLimit(app: FastifyInstance, max = 120) {
  await app.register(rateLimit, {
    max,
    timeWindow: "1 minute",
    errorResponseBuilder: (request, { statusCode }) => ({
      statusCode,
      code: "rate_limited",
      message: "Too many requests. Try again in a minute.",
      requestId: request.id,
    }),
  });
}
