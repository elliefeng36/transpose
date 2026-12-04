import assert from "assert";
import { assemble } from "@mit-sdg/sync-engine/assembly";
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { afterAll, beforeAll, beforeEach, describe, it } from "bun:test";
import { composition } from "../compositions/Transposing.ts";
import { AuthenticatingConcept } from "../concepts/Authenticating.ts";
import { CatalogSearchingConcept } from "../concepts/CatalogSearching.ts";
import { MatchingConcept, RateLimited, type Candidate } from "../concepts/Matching.ts";
import { SessioningConcept } from "../concepts/Sessioning.ts";
import { PlaylistingConcept } from "../concepts/Playlisting.ts";
import { PlaylistSharingConcept } from "../concepts/PlaylistSharing.ts";
import { SongRegisteringConcept } from "../concepts/SongRegistering.ts";
import { applicationConceptSet, concepts } from "../concepts.ts";
import type { Platform } from "../link-parsing-utils.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

const BRIGHTSIDE_SPOTIFY = "https://open.spotify.com/track/003vvx7Niy0yvhvHt4a68B";
const BRIGHTSIDE_YOUTUBE = "https://www.youtube.com/watch?v=gGdGFtwCNBE";
const ROAR_SPOTIFY = "https://open.spotify.com/track/6F5c58TMEs1byxUstkzVeM";
const ROAR_YOUTUBE = "https://www.youtube.com/watch?v=CevxZvSJLk8";

// The YouTube videos have no length here, as when YouTube's quota has run out and only oEmbed
// can describe them; the tests that check lengths give their own. In the search index every song
// is within a second or two of its counterpart.
const details = new Map<string, { title: string; artist: string; isrc?: string; duration?: number }>([
  ["SPOTIFY:003vvx7Niy0yvhvHt4a68B", { title: "Mr. Brightside", artist: "The Killers", isrc: "USIR20400274", duration: 222 }],
  ["YOUTUBE:gGdGFtwCNBE", { title: "Mr. Brightside", artist: "The Killers" }],
  ["YOUTUBE:CevxZvSJLk8", { title: "Roar", artist: "Katy Perry" }],
  ["SPOTIFY:6F5c58TMEs1byxUstkzVeM", { title: "Roar", artist: "Katy Perry", isrc: "USCA21301180", duration: 223 }],
]);
const searchIndex = new Map<string, Candidate>([
  ["YOUTUBE:Mr. Brightside:The Killers", { songId: "gGdGFtwCNBE", duration: 223 }],
  ["SPOTIFY:Mr. Brightside:The Killers", { songId: "003vvx7Niy0yvhvHt4a68B", duration: 222 }],
  ["YOUTUBE:Roar:Katy Perry", { songId: "CevxZvSJLk8", duration: 224 }],
  ["SPOTIFY:Roar:Katy Perry", { songId: "6F5c58TMEs1byxUstkzVeM", duration: 223 }],
]);

// one request that registers two songs
const RegisterTwo = endpoint(
  "/test/register-two",
  ({ first, second, a, b }) =>
    receive({ first, second })
      .then(concepts.SongRegistering.register({ link: first }).responds({ song: a }))
      .then(concepts.SongRegistering.register({ link: second }).responds({ song: b }))
      .then(respond({ a, b })),
  { input: { required: ["first", "second"] } },
);

// what the search finds among the fixtures above: the one song it knows, or nothing
function found(platform: Platform, title: string, artist: string): Candidate[] {
  const song = searchIndex.get(`${platform}:${title}:${artist}`);
  return song === undefined ? [] : [song];
}

let searches = 0;
let search = async (platform: Platform, title: string, artist: string) => {
  searches++;
  return found(platform, title, artist);
};

let clock = new Date("2026-11-21T12:00:00Z");

let testDb: TestDb;
let app: ReturnType<typeof build>;

function build() {
  return assemble({
    conceptSet: applicationConceptSet,
    instances: {
      Authenticating: new AuthenticatingConcept(testDb.db),
      Sessioning: new SessioningConcept(),
      Playlisting: new PlaylistingConcept(testDb.db),
      CatalogSearching: new CatalogSearchingConcept(testDb.db, async () => [], async () => null),
      PlaylistSharing: new PlaylistSharingConcept(testDb.db),
      SongRegistering: new SongRegisteringConcept(
        testDb.db,
        async (platform, songId) => details.get(`${platform}:${songId}`) ?? null,
        async () => null,
      ),
      Matching: new MatchingConcept(
        testDb.db,
        (p, t, a) => search(p, t, a),
        () => clock,
      ),
    },
    composition: { Transposing: composition, Test: { RegisterTwo } },
  });
}

async function register(link: string): Promise<string> {
  const result = await app.concepts.SongRegistering.register({ link });
  await app.whenIdle();
  return (result as { song: string }).song;
}

async function registerTwo(first: string, second: string) {
  const result = await app.invoker.invoke("/test/register-two", { first, second });
  await app.whenIdle();
  assert.ok(result.ok, JSON.stringify(result));
  return result.value as { a: string; b: string };
}

async function link(song: string, platform: Platform) {
  return app.concepts.SongRegistering._link({ song, platform });
}

// every link except the one the song was registered from
async function otherLinks(song: string) {
  const links = await app.concepts.SongRegistering._links({ song });
  return links.map((l) => l.url);
}

beforeAll(async () => {
  testDb = await openTestDb();
}, 120_000);

beforeEach(async () => {
  await testDb.db.dropDatabase();
  searches = 0;
  clock = new Date("2026-11-21T12:00:00Z");
  search = async (platform, title, artist) => {
    searches++;
    return found(platform, title, artist);
  };
  app = build();
});

afterAll(async () => {
  await testDb.close();
});

describe("Transposing", () => {
  it("adds the YouTube link to a song registered from Spotify", async () => {
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), [{ url: BRIGHTSIDE_YOUTUBE }]);
  });

  it("adds the Spotify link to a song registered from YouTube", async () => {
    const song = await register(ROAR_YOUTUBE);
    assert.deepStrictEqual(await link(song, "SPOTIFY"), [{ url: ROAR_SPOTIFY }]);
  });

  it("gives each of two songs registered in one request its own Spotify link", async () => {
    const { a, b } = await registerTwo(BRIGHTSIDE_YOUTUBE, ROAR_YOUTUBE);
    assert.deepStrictEqual(await otherLinks(a), [BRIGHTSIDE_SPOTIFY]);
    assert.deepStrictEqual(await otherLinks(b), [ROAR_SPOTIFY]);
  });

  it("gives each of two songs registered in one request its own YouTube link", async () => {
    const { a, b } = await registerTwo(BRIGHTSIDE_SPOTIFY, ROAR_SPOTIFY);
    assert.deepStrictEqual(await otherLinks(a), [BRIGHTSIDE_YOUTUBE]);
    assert.deepStrictEqual(await otherLinks(b), [ROAR_YOUTUBE]);
  });

  it("doesn't search again when the same link is registered twice", async () => {
    const first = await register(BRIGHTSIDE_SPOTIFY);
    const second = await register(BRIGHTSIDE_SPOTIFY);
    assert.strictEqual(first, second);
    assert.strictEqual(searches, 1);
  });

  it("keeps only the song's own link when the other platform has no match", async () => {
    search = async () => {
      searches++;
      return [];
    };
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), []);
    assert.deepStrictEqual(await link(song, "SPOTIFY"), [{ url: BRIGHTSIDE_SPOTIFY }]);
  });

  it("still registers the song when the search fails, and retries next time", async () => {
    search = async () => {
      searches++;
      throw new Error("network down");
    };
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), []);
    const matching = app.concepts.Matching;
    await matching.find({ platform: "YOUTUBE", title: "Mr. Brightside", artist: "The Killers" });
    assert.strictEqual(searches, 2);
  });

  it("stops searching a platform once its quota runs out, until it resets", async () => {
    search = async () => {
      searches++;
      throw new RateLimited("YOUTUBE", new Date("2026-11-22T08:00:00Z"));
    };
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), []);
    assert.strictEqual(searches, 1);

    // more adds while paused: no calls to YouTube at all
    await register(BRIGHTSIDE_SPOTIFY);
    await app.concepts.Matching.find({ platform: "YOUTUBE", title: "Roar", artist: "Katy Perry" });
    assert.strictEqual(searches, 1);

    // after the reset, the next add searches again and gets its link
    clock = new Date("2026-11-22T08:00:01Z");
    search = async (platform, title, artist) => {
      searches++;
      return found(platform, title, artist);
    };
    await register(BRIGHTSIDE_SPOTIFY);
    assert.strictEqual(searches, 2);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), [{ url: BRIGHTSIDE_YOUTUBE }]);
  });

  it("skips a video whose length is more than 10 seconds off the Spotify song's", async () => {
    // Spotify's "Mr. Brightside" is 3:42; YouTube's top answer is a 2:05 clip of something else
    search = async () => {
      searches++;
      return [
        { songId: "otherSong01", duration: 125 },
        { songId: "gGdGFtwCNBE", duration: 223 },
      ];
    };
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), [{ url: BRIGHTSIDE_YOUTUBE }]);
  });

  it("adds no link when nothing the search found is the song's length", async () => {
    search = async () => {
      searches++;
      return [{ songId: "otherSong01", duration: 125 }];
    };
    const song = await register(BRIGHTSIDE_SPOTIFY);
    assert.deepStrictEqual(await link(song, "YOUTUBE"), []);
  });

  it("checks the Spotify song against the length of a song registered from YouTube", async () => {
    // Roar's real music video is 4:30 and the song on Spotify is 3:43, so they don't count as the same
    details.set("YOUTUBE:CevxZvSJLk8", { title: "Roar", artist: "Katy Perry", duration: 270 });
    try {
      const song = await register(ROAR_YOUTUBE);
      assert.deepStrictEqual(await link(song, "SPOTIFY"), []);
    } finally {
      details.set("YOUTUBE:CevxZvSJLk8", { title: "Roar", artist: "Katy Perry" });
    }
  });

  it("takes the first song the search found when the song's length is unknown", async () => {
    // the Spotify search finds a song 40 seconds longer than the video, which only counts because
    // the video's length is unknown
    search = async () => {
      searches++;
      return [{ songId: "6F5c58TMEs1byxUstkzVeM", duration: 263 }];
    };
    const song = await register(ROAR_YOUTUBE);
    assert.deepStrictEqual(await link(song, "SPOTIFY"), [{ url: ROAR_SPOTIFY }]);
  });
});
