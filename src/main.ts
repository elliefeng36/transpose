// The Transpose web app: the React UI at /, the app's endpoints under /api (src/edge.ts says how
// they meet the browser), and a health check. Start it with `bun run dev`.
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { buildApplication } from "./build.ts";
import { db } from "./db.ts";
import { correlation, SESSION_COOKIE, transposeHttpPolicy } from "./edge.ts";
import { exportPlaylist } from "./playlist-export.ts";
import index from "./web/index.html";

const production = process.env["NODE_ENV"] === "production";
const hostname = process.env["HOST"] ?? (production ? "0.0.0.0" : "localhost");
const port = Number(process.env["PORT"] ?? 3000);
// the exact origin people open the app at; requests from anywhere else are refused
const localHostname = hostname === "0.0.0.0" ? "localhost" : hostname;
const configuredOrigin = process.env["PUBLIC_ORIGIN"];
const origin = new URL(configuredOrigin ?? `http://${localHostname}:${port}`);
if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password ||
    origin.pathname !== "/" || origin.search || origin.hash) {
  throw new Error("PUBLIC_ORIGIN must be the site's origin, with no path, query, or fragment.");
}
const publicOrigin = origin.origin;

const application = buildApplication();
const api = createHttpHandler({
  application,
  gateway: createGateway({ application }),
  policy: transposeHttpPolicy(publicOrigin),
  correlation,
});

// The policy prefixes a root-path Secure cookie with __Host-.
const cookieName = `__Host-${SESSION_COOKIE}`;
const noStore = { "Cache-Control": "no-store" };

// Exporting sends the track list to Soundiiz, an outside service, so it's a host route rather
// than an endpoint. It reads the same session cookie and the same concept queries.
async function exportRoute(request: Request) {
  const origin = request.headers.get("Origin");
  if (origin !== null && origin !== publicOrigin) return new Response(null, { status: 403 });
  const session = new Bun.CookieMap(request.headers.get("Cookie") ?? "").get(cookieName);
  const [active] = session ? await application.concepts.Sessioning._active({ session }) : [];
  if (active === undefined) {
    return Response.json({ error: "Sign in to export." }, { status: 401, headers: noStore });
  }
  const { Playlisting, PlaylistSharing } = application.concepts;
  return exportPlaylist(await request.json().catch(() => null), active.subject, {
    async loadPlaylist(playlist, user) {
      const [details] = await Playlisting._details({ playlist });
      if (details === undefined) return null;
      const { allowed } = await PlaylistSharing._canView({ playlist, user });
      if (!allowed) return null;
      const songs = await Playlisting._getSongs({ playlist });
      return { title: details.title, songs: songs.map(({ song }) => ({ song, addedBy: "" })) };
    },
  });
}

const server = Bun.serve({
  hostname,
  port,
  development: !production,
  routes: {
    "/": index,
    "/health": async () => {
      try {
        await db.command({ ping: 1 }, { timeoutMS: 3000 });
        return Response.json({ status: "ok" }, { headers: noStore });
      } catch {
        return Response.json({ status: "unavailable" }, { status: 503, headers: noStore });
      }
    },
    "/api/playlists/export": { POST: exportRoute },
  },
  fetch(request) {
    if (new URL(request.url).pathname.startsWith("/api/")) return api(request);
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Transpose is running at ${publicOrigin} (listening on ${server.url})`);
