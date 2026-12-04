import assert from "assert";
import { afterAll, beforeAll, beforeEach, describe, it } from "bun:test";
import {
  BlankSearch,
  CatalogSearchingConcept,
  NotASong,
  SlowDown,
  type CatalogTrack,
  type SongDetails,
} from "../concepts/CatalogSearching.ts";
import type { Platform } from "../link-parsing-utils.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

// what Spotify's catalog has for "memory cats", best first
const BROADWAY: CatalogTrack = {
  songId: "4lCDmtYhqVRk8bPHoBM0bd",
  title: "Memory",
  artist: 'Andrew Lloyd Webber, "Cats" 1983 Broadway Cast, Betty Buckley',
  album: "Cats (Original Broadway Cast Recording)",
  duration: 321,
  art: "https://i.scdn.co/image/broadway",
};
const HUDSON: CatalogTrack = {
  songId: "6oBWDOpDLMpWYx8ZeRNbYD",
  title: 'Memory - From The Motion Picture Soundtrack "Cats"',
  artist: "Jennifer Hudson",
  album: 'Memory (From The Motion Picture Soundtrack "Cats")',
  duration: 265,
  art: "",
};
const withUrl = (track: CatalogTrack) => ({ ...track, url: `https://open.spotify.com/track/${track.songId}` });

const HOUR = 60 * 60 * 1000;
const VIDEO = "memoryVid01";

let testDb: TestDb;
let catalogSearching: CatalogSearchingConcept;
let asked: string[];
let now: Date;
// what the next catalog call does; by default it finds the two Memory tracks for "memory cats"
let answer: (text: string) => Promise<CatalogTrack[]>;
// the songs looked up by platform and id, and what the next lookup answers
let lookedUp: string[];
let details: (platform: Platform, songId: string) => Promise<SongDetails | null>;

beforeAll(async () => {
  testDb = await openTestDb();
}, 120_000);

beforeEach(async () => {
  await testDb.db.dropDatabase();
  asked = [];
  now = new Date("2026-11-29T12:00:00Z");
  answer = async (text) => (text === "memory cats" ? [BROADWAY, HUDSON] : []);
  lookedUp = [];
  details = async (platform, songId) =>
    platform === "SPOTIFY" && songId === BROADWAY.songId
      ? { title: BROADWAY.title, artist: BROADWAY.artist, duration: BROADWAY.duration }
      : platform === "YOUTUBE" && songId === VIDEO
        ? { title: "Memory", artist: "Betty Buckley" }
        : null;
  catalogSearching = new CatalogSearchingConcept(
    testDb.db,
    (text) => {
      asked.push(text);
      return answer(text);
    },
    (platform, songId) => {
      lookedUp.push(`${platform}:${songId}`);
      return details(platform, songId);
    },
    () => now,
  );
});

afterAll(async () => {
  await testDb.close();
});

async function results(text: string) {
  const { search } = await catalogSearching.search({ text });
  return catalogSearching._results({ search });
}

describe("CatalogSearching", () => {
  it("keeps the tracks the search found, best first, each with its link", async () => {
    assert.deepStrictEqual(await results("memory cats"), [withUrl(BROADWAY), withUrl(HUDSON)]);
  });

  it("answers the same text again without asking Spotify, whatever its case and spacing", async () => {
    const first = await catalogSearching.search({ text: "memory cats" });
    const again = await catalogSearching.search({ text: "  Memory   CATS " });
    assert.strictEqual(again.search, first.search);
    assert.deepStrictEqual(asked, ["memory cats"]);
  });

  it("keeps a search that found nothing, so it isn't asked again either", async () => {
    assert.deepStrictEqual(await results("no such song"), []);
    assert.deepStrictEqual(await results("no such song"), []);
    assert.deepStrictEqual(asked, ["no such song"]);
  });

  it("forgets a search a day later, so the next one asks again", async () => {
    const first = await catalogSearching.search({ text: "memory cats" });
    now = new Date(now.getTime() + 23 * HOUR);
    assert.strictEqual((await catalogSearching.search({ text: "memory cats" })).search, first.search);

    now = new Date(now.getTime() + 2 * HOUR);
    const later = await catalogSearching.search({ text: "memory cats" });
    assert.notStrictEqual(later.search, first.search);
    assert.deepStrictEqual(asked, ["memory cats", "memory cats"]);
    // the old search is gone, not just passed over
    assert.deepStrictEqual(await catalogSearching._results({ search: first.search }), []);
  });

  it("asks again after a search that failed", async () => {
    const quiet = console.error;
    console.error = () => {};
    answer = async () => {
      throw new Error("network down");
    };
    try {
      assert.deepStrictEqual(await results("memory cats"), []);
    } finally {
      console.error = quiet;
    }
    answer = async () => [BROADWAY];
    assert.deepStrictEqual(await results("memory cats"), [withUrl(BROADWAY)]);
    assert.strictEqual(asked.length, 2);
  });

  it("stops asking Spotify while it says to slow down, then asks again", async () => {
    answer = async () => {
      throw new SlowDown(new Date(now.getTime() + 30_000));
    };
    assert.deepStrictEqual(await results("memory cats"), []);

    // other text, during the pause: nothing is asked
    answer = async () => [BROADWAY];
    now = new Date(now.getTime() + 10_000);
    assert.deepStrictEqual(await results("memory"), []);
    assert.deepStrictEqual(asked, ["memory cats"]);

    // after the pause, both searches ask again
    now = new Date(now.getTime() + 25_000);
    assert.deepStrictEqual(await results("memory cats"), [withUrl(BROADWAY)]);
    assert.deepStrictEqual(await results("memory"), [withUrl(BROADWAY)]);
    assert.deepStrictEqual(asked, ["memory cats", "memory cats", "memory"]);
  });

  it("refuses blank text without asking Spotify", async () => {
    await assert.rejects(catalogSearching.search({ text: "   " }), BlankSearch);
    assert.deepStrictEqual(asked, []);
  });

  it("has no results for a search it doesn't know", async () => {
    assert.deepStrictEqual(await catalogSearching._results({ search: "no-such-search" }), []);
  });
});

describe("CatalogSearching lookups", () => {
  const broadway = `https://open.spotify.com/track/${BROADWAY.songId}`;

  async function song(link: string) {
    const { lookup } = await catalogSearching.lookup({ link });
    return catalogSearching._lookup({ lookup });
  }

  it("says which song a link names, with its original link", async () => {
    assert.deepStrictEqual(await song(`spotify:track:${BROADWAY.songId}`), [
      {
        platform: "SPOTIFY",
        songId: BROADWAY.songId,
        url: broadway,
        title: BROADWAY.title,
        artist: BROADWAY.artist,
        duration: 321,
      },
    ]);
  });

  it("gives a length of 0 when the platform didn't report one", async () => {
    assert.deepStrictEqual(await song(`https://youtu.be/${VIDEO}`), [
      {
        platform: "YOUTUBE",
        songId: VIDEO,
        url: `https://www.youtube.com/watch?v=${VIDEO}`,
        title: "Memory",
        artist: "Betty Buckley",
        duration: 0,
      },
    ]);
  });

  it("answers the same song again for a day without asking the platform", async () => {
    const first = await catalogSearching.lookup({ link: broadway });
    now = new Date(now.getTime() + 23 * HOUR);
    const again = await catalogSearching.lookup({ link: `${broadway}?si=shared` });
    assert.strictEqual(again.lookup, first.lookup);
    assert.deepStrictEqual(lookedUp, [`SPOTIFY:${BROADWAY.songId}`]);

    now = new Date(now.getTime() + 2 * HOUR);
    const later = await catalogSearching.lookup({ link: broadway });
    assert.notStrictEqual(later.lookup, first.lookup);
    assert.strictEqual(lookedUp.length, 2);
    // the old lookup is gone, not just passed over
    assert.deepStrictEqual(await catalogSearching._lookup({ lookup: first.lookup }), []);
  });

  it("refuses a link that isn't to a song, or to a song the platform doesn't have", async () => {
    await assert.rejects(
      catalogSearching.lookup({ link: "https://open.spotify.com/album/1111111111111111111111" }),
      NotASong,
    );
    assert.deepStrictEqual(lookedUp, []);
    await assert.rejects(
      catalogSearching.lookup({ link: "https://open.spotify.com/track/0000000000000000000000" }),
      NotASong,
    );
    assert.deepStrictEqual(lookedUp, ["SPOTIFY:0000000000000000000000"]);
  });

  it("keeps nothing when the platform can't be reached, so the next lookup asks again", async () => {
    details = async () => {
      throw new Error("network down");
    };
    await assert.rejects(catalogSearching.lookup({ link: broadway }), /network down/);
    details = async () => ({ title: BROADWAY.title, artist: BROADWAY.artist });
    assert.strictEqual((await song(broadway)).length, 1);
    assert.strictEqual(lookedUp.length, 2);
  });

  it("has no song for a lookup it doesn't know", async () => {
    assert.deepStrictEqual(await catalogSearching._lookup({ lookup: "no-such-lookup" }), []);
  });
});
