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
  art: "https://i.scdn.co/image/broadway",
};
const HUDSON: CatalogTrack = {
  songId: "3333333333333333333333",
  title: 'Memory - From The Motion Picture Soundtrack "Cats"',
  artist: "Jennifer Hudson",
  album: 'Memory (From The Motion Picture Soundtrack "Cats")',
  duration: 265,
  art: "https://i.scdn.co/image/hudson",
};
let catalogSearches = 0;

// what Spotify and YouTube say about a song, for both SongRegistering and CatalogSearching
async function lookupSong(platform: string, songId: string) {
  for (const track of [BROADWAY, HUDSON]) {
    if (songId === track.songId) {
      return { title: track.title, artist: track.artist, duration: track.duration };
    }
  }
  return platform === "SPOTIFY"
    ? { title: "Mr. Brightside", artist: "The Killers", duration: 222 }
    : { title: "Mr. Brightside", artist: "The Killers" };
}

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
        lookupSong,
        async () => null,
      ),
      Playlisting: new PlaylistingConcept(db),
      // YouTube has two videos of Jennifer Hudson's "Memory" that are as long as the song, so one
      // can be rejected, and ranks a music video with a long intro above them, which is too long
      Matching: new MatchingConcept(db, async (platform, title) =>
        platform !== "YOUTUBE"
          ? []
          : title === HUDSON.title
            ? [
                { songId: "hudsonMV001", duration: 312 },
                { songId: "hudsonVid01", duration: 267 },
                { songId: "hudsonVid02", duration: 262 },
              ]
            : [{ songId: "gGdGFtwCNBE", duration: 223 }],
      ),
      PlaylistSharing: new PlaylistSharingConcept(db),
      CatalogSearching: new CatalogSearchingConcept(
        db,
        async (text) => {
          catalogSearches++;
          return text === "memory cats" ? [BROADWAY, HUDSON] : [];
        },
        lookupSong,
      ),
    },
    composition: {
      Transposing: transposing,
      SharingPlaylists: sharing,
      ...endpoints,
    },
  });
}

// what an invitation lets the invitee do, as the invite popup starts out
const ADD_ONLY = { canAdd: true, canRemove: false };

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
      (await alex("/playlists/invite", { playlist, invitee: "nobody", ...ADD_ONLY })).status,
    ).toBe(404);
    const {
      body: { invite },
    } = await alex("/playlists/invite", { playlist, invitee: "sam", ...ADD_ONLY });
    expect(
      (await alex("/playlists/invite", { playlist, invitee: "sam", ...ADD_ONLY })).status,
    ).toBe(403);
    expect(
      (await sam("/playlists/invite", { playlist, invitee: "alex", ...ADD_ONLY })).status,
    ).toBe(403);

    expect((await sam("/invites/list")).body).toEqual({
      invites: [
        {
          invite,
          playlist,
          inviter: "alex",
          canAdd: true,
          canRemove: false,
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
      (await sam("/playlists/invite", { playlist, invitee: "jules", ...ADD_ONLY })).status,
    ).toBe(200);
    expect(
      (await sam("/playlists/invite", { playlist, invitee: "alex", ...ADD_ONLY })).status,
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

  it("previews a song before it's added, and adds it with the match that was checked", async () => {
    const avery = browser();
    const hudson = `https://open.spotify.com/track/${HUDSON.songId}`;
    expect((await avery("/songs/preview", { link: hudson })).status).toBe(401);
    await avery("/auth/register", {
      username: "avery",
      password: "avery's password",
    });

    // YouTube's top result is a music video 47 seconds longer than the song, so the match skips it
    const preview = await avery("/songs/preview", { link: hudson });
    expect(preview.body).toEqual({
      song: {
        platform: "SPOTIFY",
        songId: HUDSON.songId,
        url: hudson,
        title: HUDSON.title,
        artist: HUDSON.artist,
        duration: 265,
      },
      counterpart: {
        match: expect.any(String),
        url: "https://www.youtube.com/watch?v=hudsonVid01",
      },
    });
    // checking a song doesn't bring it into Transpose
    expect(
      (await avery("/songs/search", { text: "Jennifer Hudson" })).body,
    ).toEqual({ songs: [] });

    // the first video is a different song, so the next one takes its place
    const { match } = preview.body.counterpart;
    expect(
      (
        await avery("/songs/reject-match", {
          match,
          songId: "hudsonVid01",
        })
      ).body,
    ).toEqual({
      counterpart: { match, url: "https://www.youtube.com/watch?v=hudsonVid02" },
    });
    // previewing again shows the corrected match
    expect(
      (await avery("/songs/preview", { link: hudson })).body.counterpart,
    ).toEqual({ match, url: "https://www.youtube.com/watch?v=hudsonVid02" });

    // adding the song gives it the video that was checked
    const {
      body: { playlist },
    } = await avery("/playlists/create", { title: "Checked" });
    const added = await avery("/playlists/add-link", {
      playlist,
      link: hudson,
    });
    const youtubeLink = {
      platform: "YOUTUBE",
      songId: "hudsonVid02",
      url: "https://www.youtube.com/watch?v=hudsonVid02",
    };
    // the search of registered songs answers with whole records, links and all
    expect(
      (await avery("/songs/search", { text: "Jennifer Hudson" })).body,
    ).toEqual({
      songs: [
        {
          song: expect.objectContaining({
            _id: added.body.song,
            title: HUDSON.title,
            links: [youtubeLink],
          }),
        },
      ],
    });

    // with every candidate rejected, there is no match left
    expect(
      (
        await avery("/songs/reject-match", {
          match,
          songId: "hudsonVid02",
        })
      ).body,
    ).toEqual({ counterpart: null });

    // a YouTube link with no length and no Spotify match
    expect(
      (await avery("/songs/preview", { link: "https://youtu.be/coverVid002" }))
        .body,
    ).toEqual({
      song: {
        platform: "YOUTUBE",
        songId: "coverVid002",
        url: "https://www.youtube.com/watch?v=coverVid002",
        title: "Mr. Brightside",
        artist: "The Killers",
        duration: 0,
      },
      counterpart: null,
    });
    expect(
      (
        await avery("/songs/preview", {
          link: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
        })
      ).status,
    ).toBe(400);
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
    } = await casey("/playlists/invite", { playlist, invitee: "jordan", ...ADD_ONLY });
    expect((await jordan("/invites/decline", { invite })).body).toEqual({
      invite,
    });
    expect((await jordan("/invites/accept", { invite })).status).toBe(403);
    expect((await jordan("/playlists/list")).body).toEqual({ playlists: [] });
  });

  it("lets the owner choose what an invitee can do, change it later, and remove a member", async () => {
    const [owner, listener, editor] = [browser(), browser(), browser()];
    for (const [call, username] of [[owner, "olive"], [listener, "lee"], [editor, "eden"]] as const) {
      await call("/auth/register", { username, password: `${username}'s password` });
    }
    const {
      body: { playlist },
    } = await owner("/playlists/create", { title: "Choir practice" });
    await owner("/playlists/add-link", { playlist, link: spotifyLink });
    const [{ song }] = (await owner("/playlists/view", { playlist })).body.page.songs;

    // permissions must be said, as true or false
    expect((await owner("/playlists/invite", { playlist, invitee: "lee" })).status).toBe(400);
    expect(
      (await owner("/playlists/invite", { playlist, invitee: "lee", canAdd: "no", canRemove: false })).status,
    ).toBe(400);

    // lee can only listen; eden can add and remove
    const listenOnly = await owner("/playlists/invite", {
      playlist,
      invitee: "lee",
      canAdd: false,
      canRemove: false,
    });
    expect(listenOnly.status).toBe(200);
    expect((await listener("/invites/list")).body.invites).toMatchObject([
      { playlist, inviter: "olive", canAdd: false, canRemove: false },
    ]);
    await listener("/invites/accept", { invite: listenOnly.body.invite });
    const editing = await owner("/playlists/invite", {
      playlist,
      invitee: "eden",
      canAdd: true,
      canRemove: true,
    });
    await editor("/invites/accept", { invite: editing.body.invite });

    const page = (await listener("/playlists/view", { playlist })).body.page;
    expect(page).toMatchObject({
      canAdd: false,
      canRemove: false,
      members: [
        { member: "lee", canAdd: false, canRemove: false },
        { member: "eden", canAdd: true, canRemove: true },
      ],
    });
    expect((await listener("/playlists/add-link", { playlist, link: spotifyLink })).status).toBe(403);
    expect((await listener("/playlists/remove-song", { playlist, id: song._id })).status).toBe(403);

    // a member can't give anyone more than they have
    const jamie = browser();
    await jamie("/auth/register", { username: "jamie", password: "jamie's password" });
    expect(
      (await listener("/playlists/invite", { playlist, invitee: "jamie", canAdd: true, canRemove: false })).status,
    ).toBe(403);
    expect(
      (await listener("/playlists/invite", { playlist, invitee: "jamie", canAdd: false, canRemove: false })).status,
    ).toBe(200);

    // only the owner changes permissions
    const upgrade = { playlist, member: "lee", canAdd: true, canRemove: false };
    expect((await editor("/playlists/set-permissions", upgrade)).status).toBe(403);
    expect((await owner("/playlists/set-permissions", upgrade)).body).toEqual({
      member: "lee",
      canAdd: true,
      canRemove: false,
    });
    expect((await listener("/playlists/view", { playlist })).body.page).toMatchObject({
      canAdd: true,
      canRemove: false,
    });

    // and only the owner removes members; a removed member loses the playlist
    expect((await editor("/playlists/remove-member", { playlist, member: "lee" })).status).toBe(403);
    expect((await owner("/playlists/remove-member", { playlist, member: "lee" })).body).toEqual({
      removed: "lee",
    });
    expect((await listener("/playlists/view", { playlist })).status).toBe(404);
    expect((await listener("/playlists/list")).body).toEqual({ playlists: [] });
    expect((await owner("/playlists/remove-member", { playlist, member: "lee" })).status).toBe(403);
    expect((await owner("/playlists/remove-member", { playlist, member: "olive" })).status).toBe(403);
  });

  it("lets members leave, hands a shared playlist to a new owner, and deletes it when the last person does", async () => {
    const [first, second, third] = [browser(), browser(), browser()];
    for (const [call, username] of [[first, "fern"], [second, "sage"], [third, "thyme"]] as const) {
      await call("/auth/register", { username, password: `${username}'s password` });
    }
    const {
      body: { playlist },
    } = await first("/playlists/create", { title: "Herb garden" });
    for (const [call, username] of [[second, "sage"], [third, "thyme"]] as const) {
      const { body } = await first("/playlists/invite", { playlist, invitee: username, ...ADD_ONLY });
      await call("/invites/accept", { invite: body.invite });
    }
    const pendingFriend = browser();
    await pendingFriend("/auth/register", { username: "basil", password: "basil's password" });
    await first("/playlists/invite", { playlist, invitee: "basil", ...ADD_ONLY });

    // a member leaves: the playlist goes from their list and stays for everyone else
    expect((await third("/playlists/leave", { playlist })).body).toEqual({ left: true });
    expect((await third("/playlists/list")).body).toEqual({ playlists: [] });
    expect((await third("/playlists/leave", { playlist })).status).toBe(403);
    // the owner can't just leave, or delete a playlist someone else is on
    expect((await first("/playlists/leave", { playlist })).status).toBe(403);
    expect(await first("/playlists/delete", { playlist })).toEqual({ status: 409, body: { error: "CONFLICT" } });
    expect((await second("/playlists/delete", { playlist })).status).toBe(403);

    // so the owner hands it to a member, and leaves
    expect((await first("/playlists/hand-over", { playlist, newOwner: "thyme" })).status).toBe(403);
    expect((await second("/playlists/hand-over", { playlist, newOwner: "sage" })).status).toBe(403);
    expect((await first("/playlists/hand-over", { playlist, newOwner: "sage" })).body).toEqual({
      owner: "sage",
    });
    expect((await first("/playlists/list")).body).toEqual({ playlists: [] });
    expect((await first("/playlists/view", { playlist })).status).toBe(404);
    expect((await second("/playlists/view", { playlist })).body.page).toMatchObject({
      owner: "sage",
      canAdd: true,
      canRemove: true,
      members: [],
    });
    // the invitation fern sent still stands
    expect((await pendingFriend("/invites/list")).body.invites).toMatchObject([
      { playlist, inviter: "fern", owner: "sage" },
    ]);

    // sage is the last one on it, so deleting it ends it for good
    expect((await first("/playlists/delete", { playlist })).status).toBe(403);
    expect((await second("/playlists/delete", { playlist })).body).toEqual({ deleted: true });
    expect((await second("/playlists/list")).body).toEqual({ playlists: [] });
    expect((await second("/playlists/view", { playlist })).status).toBe(404);
    expect((await pendingFriend("/invites/list")).body).toEqual({ invites: [] });
    expect((await second("/playlists/delete", { playlist })).status).toBe(403);
    // its title is free again
    expect((await second("/playlists/create", { title: "Herb garden" })).status).toBe(200);

    expect((await browser()("/playlists/delete", { playlist })).status).toBe(401);
    expect((await browser()("/playlists/hand-over", { playlist, newOwner: "sage" })).status).toBe(401);
  });
});
