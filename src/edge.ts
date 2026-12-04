// How the app's endpoints meet the browser: under /api, with the session in an HttpOnly cookie
// and every refusal mapped to an HTTP category. The generated TransposeWireHttp contract and the
// browser host (src/main.ts) both use this policy.
import { httpPolicy, type HttpPolicy, type HttpPublicErrorCategory } from "@mit-sdg/sync-engine-http/policy";

export const SESSION_COOKIE = "transpose-session";

export const publicErrors: Readonly<Record<string, HttpPublicErrorCategory>> = Object.freeze({
  // Authenticating
  INVALID_CREDENTIALS: "UNAUTHORIZED",
  USERNAME_TAKEN: "CONFLICT",
  // endpoint answers
  NOT_SIGNED_IN: "UNAUTHORIZED",
  PLAYLIST_UNAVAILABLE: "NOT_FOUND",
  CANNOT_ADD: "FORBIDDEN",
  CANNOT_REMOVE: "FORBIDDEN",
  SONG_MISSING: "NOT_FOUND",
  NO_SUCH_USER: "NOT_FOUND",
  PLAYLIST_SHARED: "CONFLICT",
  // SongRegistering, CatalogSearching, Playlisting, PlaylistSharing
  BAD_LINK: "INVALID_REQUEST",
  BLANK_SEARCH: "INVALID_REQUEST",
  PLAYLIST_EXISTS: "CONFLICT",
  PLAYLIST_NOT_FOUND: "NOT_FOUND",
  SONG_IN_PLAYLIST: "CONFLICT",
  SONG_NOT_IN_PLAYLIST: "NOT_FOUND",
  SHARING_DENIED: "FORBIDDEN",
  NOT_OWNER: "FORBIDDEN",
});

/**
 * publicOrigin is the exact origin people open the app at (http://localhost:3000 by default).
 * The cookie is Secure, which browsers allow over plain http only on localhost.
 */
export function transposeHttpPolicy(publicOrigin: string): HttpPolicy {
  return httpPolicy({
    publicOrigin,
    basePath: "/api",
    publicErrors,
    cookies: {
      session: {
        name: SESSION_COOKIE,
        input: "session",
        issue: [
          { path: "/auth/register", value: "session", expires: "expiresAt" },
          { path: "/auth/sign-in", value: "session", expires: "expiresAt" },
        ],
        clear: ["/auth/sign-out"],
      },
    },
  });
}

export const correlation = {
  resolve: (request: Request) => request.headers.get("X-Request-Id") ?? undefined,
  responseHeader: "X-Request-Id",
};
