// Supabase can route requests to different isolates. This local burst limit
// bounds work in one isolate, keyed only by a verified account or MCP role.
export function createRateLimit(max = 120, windowMs = 60_000) {
  const counts = new Map<string, number>();
  let resetAt = 0;
  return (principal: string, now = Date.now()): number => {
    if (now >= resetAt) {
      counts.clear();
      resetAt = now + windowMs;
    }
    const count = counts.get(principal) ?? 0;
    if (count >= max) return Math.ceil((resetAt - now) / 1000);
    counts.set(principal, count + 1);
    return 0;
  };
}
