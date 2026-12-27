import { afterEach, expect, it, vi } from "vitest";
import { navigateAfterAuth, watchSessionChanges } from "@/lib/session-navigation";

afterEach(() => vi.unstubAllGlobals());

it("starts a fresh document on account changes and invalidates other tabs", () => {
  const location = { replace: vi.fn(), reload: vi.fn() };
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location }));
  const postMessage = vi.fn();
  const close = vi.fn();
  class TestChannel extends EventTarget {
    postMessage = postMessage;
    close = close;
  }
  const channel = new TestChannel();
  vi.stubGlobal("BroadcastChannel", class { constructor() { return channel; } });

  const stop = watchSessionChanges();
  navigateAfterAuth("/login");
  navigateAfterAuth("/");
  expect(location.replace.mock.calls).toEqual([["/login"], ["/"]]);
  expect(postMessage).toHaveBeenCalledTimes(2);
  expect(location.reload).not.toHaveBeenCalled();

  channel.dispatchEvent(new Event("message"));
  window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  expect(location.reload).toHaveBeenCalledTimes(2);
  stop();
  expect(close).toHaveBeenCalledOnce();
  window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  expect(location.reload).toHaveBeenCalledTimes(2);
});

it("still resets the local cache in browsers without BroadcastChannel", () => {
  const replace = vi.fn();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { replace } }));
  vi.stubGlobal("BroadcastChannel", undefined);
  const stop = watchSessionChanges();
  navigateAfterAuth("/");
  expect(replace).toHaveBeenCalledWith("/");
  stop();
});
