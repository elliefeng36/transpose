// The typed client for the app's endpoints. Its types come from generated/wire.ts
// (`bun run generate`), so a changed endpoint shows up here as a type error.
import { createHttpClient } from "@mit-sdg/sync-engine-http/client";
import type { TransposeWireHttp } from "../../generated/wire.ts";

type Wire = TransposeWireHttp;
type Path = keyof Wire & string;

const client = createHttpClient<Wire>({ baseUrl: "/api" });

export type PlaylistSummary = Wire["/playlists/list"]["output"]["playlists"][number];
export type Invitation = Wire["/invites/list"]["output"]["invites"][number];
export type PlaylistPage = NonNullable<Wire["/playlists/view"]["output"]["page"]>;
export type Song = PlaylistPage["songs"][number]["song"];
export type Member = PlaylistPage["members"][number];
export type SearchResult = Wire["/songs/search"]["output"]["songs"][number];
export type SpotifyTrack = Wire["/songs/search-spotify"]["output"]["tracks"][number];
export type LinkPreview = Wire["/songs/preview"]["output"];

/** A refused or failed call. code is an HTTP category such as CONFLICT, or a client error. */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** Fired when the server says the session is gone, so the app can go back to signing in. */
export const SIGNED_OUT_EVENT = "transpose:signed-out";

export async function call<P extends Path>(path: P, input: Wire[P]["input"]): Promise<Wire[P]["output"]> {
  const send = client[path] as unknown as (input: unknown) => Promise<unknown>;
  const result = await send(input);
  if (typeof result === "object" && result !== null && "error" in result) {
    const code = String((result as { error: unknown }).error);
    if (code === "UNAUTHORIZED" && !path.startsWith("/auth/")) {
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    }
    throw new ApiError(code);
  }
  return result as Wire[P]["output"];
}

/** Exporting goes through a host route (src/main.ts), outside the generated contract. */
export async function exportPlaylist(playlist: string, destination: "spotify" | "youtube") {
  const response = await fetch("/api/playlists/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ playlist, destination }),
  });
  const body = (await response.json().catch(() => ({}))) as { shareUrl?: string; error?: string };
  if (!response.ok || typeof body.shareUrl !== "string") {
    if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    throw new Error(body.error ?? "Couldn't prepare the export. Try again.");
  }
  return body.shareUrl;
}

export function errorCode(error: unknown) {
  return error instanceof ApiError ? error.code : "INTERNAL_ERROR";
}
