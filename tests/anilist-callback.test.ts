import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/anilist/callback/route";

const connect = vi.hoisted(() => vi.fn());
vi.mock("@/lib/anilist/connection", () => ({ connectAniList: connect }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: () => ({ user: { id: "alice" } }) } },
}));

function callback(cookie: string) {
  return GET(new NextRequest("https://test.example/api/anilist/callback?state=nonce&code=code", {
    headers: { cookie: `anilist_oauth_state=${encodeURIComponent(cookie)}` },
  }));
}

it("checks the initiating user and state before exchanging an AniList code", async () => {
  for (const cookie of ["bob:nonce", "alice:other"]) {
    const rejected = await callback(cookie);
    expect(rejected.headers.get("location")).toContain("reason=invalid_state");
    expect(rejected.cookies.get("anilist_oauth_state")?.value).toBe("");
  }
  expect(connect).not.toHaveBeenCalled();
  connect.mockResolvedValueOnce({ viewer: { name: "Alice" } });
  expect((await callback("alice:nonce")).headers.get("location")).toContain("anilist=connected");
  expect(connect).toHaveBeenCalledWith("alice", "code");
});
