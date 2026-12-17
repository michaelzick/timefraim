import type { PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutoGoogleTaskSync } from "@/hooks/use-auto-google-task-sync";

const { api } = vi.hoisted(() => ({
  api: {
    syncCalendar: vi.fn(),
  },
}));

vi.mock("@/lib/api", () => ({ api }));

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });
  return { promise, resolve };
}

describe("useAutoGoogleTaskSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.syncCalendar.mockResolvedValue({
      date: "2026-04-06",
      events: [],
      calendarSync: { status: "fully_synced", syncedAt: "2026-04-06T09:00:00.000Z", hiddenEventCount: 0 },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("syncs on load, focus, and interval while enabled", async () => {
    vi.useFakeTimers();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    renderHook(
      () =>
        useAutoGoogleTaskSync({
          date: "2026-04-06",
          enabled: true,
          intervalMs: 10,
          manualSyncPending: false,
          token: "token",
        }),
      { wrapper: createWrapper(queryClient) },
    );

    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(api.syncCalendar).toHaveBeenCalledTimes(1);
    expect(api.syncCalendar).toHaveBeenNthCalledWith(1, "token", "2026-04-06", expect.any(Number));

    await act(async () => { window.dispatchEvent(new Event("focus")); });
    expect(api.syncCalendar).toHaveBeenCalledTimes(2);

    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(api.syncCalendar).toHaveBeenCalledTimes(3);
  });

  it("skips syncs when disabled or hidden", async () => {
    vi.useFakeTimers();
    const disabledClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    renderHook(
      () =>
        useAutoGoogleTaskSync({
          date: "2026-04-06",
          enabled: false,
          intervalMs: 10_000,
          manualSyncPending: false,
          token: "token",
        }),
      { wrapper: createWrapper(disabledClient) },
    );

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(api.syncCalendar).not.toHaveBeenCalled();

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const visibilitySpy = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

    renderHook(
      () =>
        useAutoGoogleTaskSync({
          date: "2026-04-06",
          enabled: true,
          intervalMs: 10,
          manualSyncPending: false,
          token: "token",
        }),
      { wrapper: createWrapper(queryClient) },
    );

    act(() => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(api.syncCalendar).not.toHaveBeenCalled();

    visibilitySpy.mockReturnValue("visible");
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(api.syncCalendar).toHaveBeenCalledTimes(1);
  });

  it("does not overlap sync requests", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const deferred = createDeferred<unknown>();
    api.syncCalendar.mockReturnValue(deferred.promise);

    renderHook(
      () =>
        useAutoGoogleTaskSync({
          date: "2026-04-06",
          enabled: true,
          intervalMs: 10_000,
          manualSyncPending: false,
          token: "token",
        }),
      { wrapper: createWrapper(queryClient) },
    );

    await waitFor(() => expect(api.syncCalendar).toHaveBeenCalledTimes(1));

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(api.syncCalendar).toHaveBeenCalledTimes(1);

    await act(async () => deferred.resolve({}));
    void act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(api.syncCalendar).toHaveBeenCalledTimes(2));
  });
});
