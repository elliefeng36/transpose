// The app's endpoints as the browser reaches them: through the HTTP handler and cookie policy
// in src/edge.ts, with fake platform APIs.
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { assemble } from "@mit-sdg/sync-engine/assembly";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { applicationConceptSet } from "../concepts.ts";
import { AuthenticatingConcept } from "../concepts/Authenticating.ts";
import {
  CatalogSearchingConcept,
  type CatalogTrack,
} from "../concepts/CatalogSearching.ts";
import { MatchingConcept } from "../concepts/Matching.ts";
import { PlaylistingConcept } from "../concepts/Playlisting.ts";
import { PlaylistSharingConcept } from "../concepts/PlaylistSharing.ts";
import { SessioningConcept } from "../concepts/Sessioning.ts";
import { SongRegisteringConcept } from "../concepts/SongRegistering.ts";
import { composition as sharing } from "../compositions/SharingPlaylists.ts";
import { composition as transposing } from "../compositions/Transposing.ts";
import { endpoints } from "../build.ts";
import { correlation, transposeHttpPolicy } from "../edge.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

const origin = "http://localhost:3000";
const spotifyLink = "https://open.spotify.com/track/003vvx7Niy0yvhvHt4a68B";

// what Spotify's catalog has for "memory cats", best first
const BROADWAY: CatalogTrack = {
  songId: "2222222222222222222222",
  title: "Memory",
  artist: 'Andrew Lloyd Webber, "Cats" 1983 Broadway Cast, Betty Buckley',
  album: "Cats (Original Broadway Cast Recording)",
  duration: 321,
};
const HUDSON: CatalogTrack = {
  songId: "3333333333333333333333",
  title: 'Memory - From The Motion Picture Soundtrack "Cats"',
  artist: "Jennifer Hudson",
  album: 'Memory (From The Motion Picture Soundtrack "Cats")',
  duration: 265,
};
let catalogSearches = 0;

let testDb: TestDb | undefined;
let handler: (request: Request) => Promise<Response>;
let app: ReturnType<typeof build>;

function build({ db }: TestDb) {
  return assemble({
    conceptSet: applicationConceptSet,
    instances: {
      Authenticating: new AuthenticatingConcept(db),
      Sessioning: new SessioningConcept(),
      SongRegistering: new SongRegisteringConcept(
        db,
        async (platform, songId) =>
          songId === BROADWAY.songId
            ? {
                title: BROADWAY.title,
                artist: BROADWAY.artist,
                duration: BROADWAY.duration,
              }
            : platform === "SPOTIFY"
              ? {
                  title: "Mr. Brightside",
                  artist: "The Killers",
                  duration: 222,
                }
              : { title: "Mr. Brightside", artist: "The Killers" },
        async () => null,
      ),
      Playlisting: new PlaylistingConcept(db),
      Matching: new MatchingConcept(db, async (platform) =>
        platform === "YOUTUBE" ? ["gGdGFtwCNBE"] : [],
      ),
      PlaylistSharing: new PlaylistSharingConcept(db),
      CatalogSearching: new CatalogSearchingConcept(db, async (text) => {
        catalogSearches++;
        return text === "memory cats" ? [BROADWAY, HUDSON] : [];
      }),
    },
    composition: {
      Transposing: transposing,
      SharingPlaylists: sharing,
      ...endpoints,
    },
  });
}

/** One browser: it keeps the session cookie the server sets, as a browser would. */
function browser() {
  let cookie: string | undefined;
  return async function call(
    path: string,
    body: Record<string, unknown> = {},
    from = origin,
  ) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Origin: from,
    };
    if (cookie !== undefined) headers["Cookie"] = cookie;
    const response = await handler(
      new Request(`${origin}/api${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }),
    );
    const set = response.headers.get("Set-Cookie");
    if (set !== null) {
      const [pair] = set.split(";");
      cookie = /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(set)
        ? undefined
        : pair;
    }
    return { status: response.status, body: (await response.json()) as any };
  };
}

beforeAll(async () => {
  testDb = await openTestDb();
  app = build(testDb);
  handler = createHttpHandler({
    application: app,
    gateway: createGateway({ application: app }),
    policy: transposeHttpPolicy(origin),
    correlation,
  });
}, 120_000);

afterAll(async () => {
  await testDb?.close();
});

describe("the library endpoints", () => {
  it("answers NOT_SIGNED_IN without a session, and keeps the session in an HttpOnly cookie", async () => {
    const alex = browser();
    expect(await alex("/auth/current")).toEqual({
      status: 401,
      body: { error: "UNAUTHORIZED" },
    });
    expect(await alex("/playlists/list")).toEqual({
      status: 401,
      body: { error: "UNAUTHORIZED" },
    });

    const created = await alex("/auth/register", {
      username: "alex",
      password: "correct horse",
    });
    expect(created).toEqual({ status: 200, body: { account: "alex" } });
    expect(await alex("/auth/current")).toEqual({
      status: 200,
      body: { account: "alex" },
    });

    // the same name can't be taken twice, and a wrong password doesn't sign in
    const other = browser();
    expect(
      (
        await other("/auth/register", {
          username: "alex",
          password: "another one",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await other("/auth/sign-in", {
          username: "alex",
          password: "wrong password",
        })
      ).status,
    ).toBe(401);

    expect((await alex("/auth/sign-out")).status).toBe(200);
    expect((await alex("/auth/current")).status).toBe(401);
  });

  it("refuses a request from another site", async () => {
    const mallory = browser();
    const result = await mallory(
      "/auth/sign-in",
      { username: "alex", password: "correct horse" },
      "https://evil.example",
    );
    expect(result.status).toBe(403);
  });

  it("shares a playlist by invitation, and lets members add by link but not remove", async () => {
    const alex = browser();
    const sam = browser();
    await alex("/auth/sign-in", {
      username: "alex",
      password: "correct horse",
    });
    await sam("/auth/register", {
      username: "sam",
      password: "sam's password",
    });

    const {
      body: { playlist },
    } = await alex("/playlists/create", { title: "Road Trip" });
    expect(typeof playlist).toBe("string");
    expect((await alex("/playlists/list")).body).toEqual({
      playlists: [{ playlist, title: "Road Trip", owner: "alex", members: [] }],
    });
    expect(
      (await alex("/playlists/create", { title: "Road Trip" })).status,
    ).toBe(409);

    // sam can't see it before joining
    expect((await sam("/playlists/view", { playlist })).status).toBe(404);
    expect((await sam("/playlists/list")).body).toEqual({ playlists: [] });

    expect(
      (await alex("/playlists/invite", { playlist, invitee: "nobody" })).status,
    ).toBe(404);
    const {
      body: { invite },
    } = await alex("/playlists/invite", { playlist, invitee: "sam" });
    expect(
      (await alex("/playlists/invite", { playlist, invitee: "sam" })).status,
    ).toBe(403);
    expect(
      (await sam("/playlists/invite", { playlist, invitee: "alex" })).status,
    ).toBe(403);

    expect((await sam("/invites/list")).body).toEqual({
      invites: [
        {
          invite,
          playlist,
          inviter: "alex",
          title: "Road Trip",
          owner: "alex",
          members: [],
        },
      ],
    });
    expect((await sam("/invites/accept", { invite })).body).toEqual({ invite });
    expect((await sam("/invites/list")).body).toEqual({ invites: [] });

    const jules = browser();
    await jules("/auth/register", {
      username: "jules",
      password: "jules's password",
    });
    expect(
      (await sam("/playlists/invite", { playlist, invitee: "jules" })).status,
    ).toBe(200);
    expect(
      (await sam("/playlists/invite", { playlist, invitee: "alex" })).status,
    ).toBe(403);
    expect((await jules("/invites/list")).body.invites).toMatchObject([
      { playlist, inviter: "sam", owner: "alex" },
    ]);

    const added = await sam("/playlists/add-link", {
      playlist,
      link: spotifyLink,
    });
    expect(added.status).toBe(200);
    expect(
      (await sam("/playlists/add-link", { playlist, link: "not a link" }))
        .status,
    ).toBe(400);
    expect(
      (await sam("/playlists/add-link", { playlist, link: spotifyLink }))
        .status,
    ).toBe(409);

    const page = (await sam("/playlists/view", { playlist })).body.page;
    expect(page).toMatchObject({
      playlist,
      title: "Road Trip",
      owner: "alex",
      canAdd: true,
      canRemove: false,
      members: [{ member: "sam", canAdd: true, canRemove: false }],
    });
    expect(page.songs).toHaveLength(1);
    const [{ song }] = page.songs;
    expect(song).toMatchObject({
      _id: added.body.song,
      title: "Mr. Brightside",
      duration: 222,
    });
    // the Transposing reaction's YouTube link is already on the playlist's copy of the song
    expect(song.links).toEqual([
      {
        platform: "YOUTUBE",
        songId: "gGdGFtwCNBE",
        url: "https://www.youtube.com/watch?v=gGdGFtwCNBE",
      },
    ]);

    expect(
      (await sam("/songs/search", { text: "bright" })).body.songs,
    ).toHaveLength(1);

    expect(
      (await sam("/playlists/remove-song", { playlist, id: song._id })).status,
    ).toBe(403);
    expect(
      (await alex("/playlists/remove-song", { playlist, id: song._id })).body,
    ).toEqual({ removed: true });
    expect(
      (await alex("/playlists/remove-song", { playlist, id: song._id })).status,
    ).toBe(404);
    expect(
      (await alex("/playlists/add-song", { playlist, id: song._id })).body,
    ).toEqual({ added: true });
  });

  it("lets someone add the other platform's link by hand, and shows it on the playlist", async () => {
    const riley = browser();
    const quinn = browser();
    await riley("/auth/register", {
      username: "riley",
      password: "riley's password",
    });
    await quinn("/auth/register", {
      username: "quinn",
      password: "quinn's password",
    });
    const {
      body: { playlist },
    } = await riley("/playlists/create", { title: "Covers" });

    // a YouTube cover the Spotify search finds nothing for
    const {
      body: { song: cover },
    } = await riley("/playlists/add-link", {
      playlist,
      link: "https://www.youtube.com/watch?v=coverVid001",
    });
    const songOf = async () =>
      (await riley("/playlists/view", { playlist })).body.page.songs.find(
        ({ song }: any) => song._id === cover,
      ).song;
    expect((await songOf()).links).toEqual([]);
    expect((await songOf()).duration).toBeUndefined();

    const spotify = "https://open.spotify.com/track/1111111111111111111111";
    expect(
      (await riley("/songs/add-link", { playlist, id: cover, link: spotify }))
        .body,
    ).toEqual({ song: cover });
    // the playlist reads the song afresh, so the new link and Spotify's length are there already
    expect(await songOf()).toMatchObject({
      duration: 222,
      links: [{ platform: "SPOTIFY", songId: "1111111111111111111111" }],
    });

    // a link that already belongs to another song isn't moved; the answer names that song
    const {
      body: { song: other },
    } = await riley("/playlists/add-link", { playlist, link: spotifyLink });
    expect(
      (
        await riley("/songs/add-link", {
          playlist,
          id: cover,
          link: spotifyLink,
        })
      ).body,
    ).toEqual({ song: other });
    expect(
      (
        await riley("/songs/add-link", {
          playlist,
          id: cover,
          link: "not a link",
        })
      ).status,
    ).toBe(400);

    // only people who may add to a playlist that has the song
    expect(
      (await quinn("/songs/add-link", { playlist, id: cover, link: spotify }))
        .status,
    ).toBe(403);
    const {
      body: { playlist: empty },
    } = await riley("/playlists/create", { title: "Empty" });
    expect(
      (
        await riley("/songs/add-link", {
          playlist: empty,
          id: cover,
          link: spotify,
        })
      ).status,
    ).toBe(404);
  });

  it("searches Spotify for songs nobody has brought in, and adds one by its link", async () => {
    const morgan = browser();
    expect(
      (await morgan("/songs/search-spotify", { text: "memory cats" })).status,
    ).toBe(401);
    await morgan("/auth/register", {
      username: "morgan",
      password: "morgan's password",
    });

    // case and extra spaces don't change the search
    const { body } = await morgan("/songs/search-spotify", {
      text: "  Memory   CATS ",
    });
    const link = (id: string) => `https://open.spotify.com/track/${id}`;
    expect(body).toEqual({
      tracks: [
        { ...BROADWAY, url: link(BROADWAY.songId) },
        { ...HUDSON, url: link(HUDSON.songId) },
      ],
    });
    // the same search again is answered without asking Spotify
    expect(
      (await morgan("/songs/search-spotify", { text: "memory cats" })).body,
    ).toEqual(body);
    expect(catalogSearches).toBe(1);
    expect(
      (await morgan("/songs/search-spotify", { text: "no such song" })).body,
    ).toEqual({ tracks: [] });
    expect(
      (await morgan("/songs/search-spotify", { text: "   " })).status,
    ).toBe(400);

    // picking a track adds it the way pasting its link does
    const {
      body: { playlist },
    } = await morgan("/playlists/create", { title: "Musicals" });
    const added = await morgan("/playlists/add-link", {
      playlist,
      link: body.tracks[0].url,
    });
    expect(added.status).toBe(200);
    const page = (await morgan("/playlists/view", { playlist })).body.page;
    expect(page.songs.map(({ song }: any) => song)).toMatchObject([
      {
        _id: added.body.song,
        title: "Memory",
        duration: 321,
        default: { songId: BROADWAY.songId },
      },
    ]);
  });

  it("lets an invitee decline", async () => {
    const casey = browser();
    const jordan = browser();
    await casey("/auth/register", {
      username: "casey",
      password: "casey's password",
    });
    await jordan("/auth/register", {
      username: "jordan",
      password: "jordan's password",
    });
    const {
      body: { playlist },
    } = await casey("/playlists/create", { title: "Rain songs!" });
    const {
      body: { invite },
    } = await casey("/playlists/invite", { playlist, invitee: "jordan" });
    expect((await jordan("/invites/decline", { invite })).body).toEqual({
      invite,
    });
    expect((await jordan("/invites/accept", { invite })).status).toBe(403);
    expect((await jordan("/playlists/list")).body).toEqual({ playlists: [] });
  });
});
