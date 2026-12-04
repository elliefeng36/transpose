import assert from "assert";
import { afterAll, beforeAll, beforeEach, describe, it } from "bun:test";
import { MatchingConcept, type Candidate } from "../concepts/Matching.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

// what YouTube found for "Until Love Overflows" by s**t kingz, best first
const ROSES = "gWju37TZfo0"; // Outkast's "Roses", on OutkastVEVO
const TV_CLIP = "5N-adb030jI"; // s**t kingz dancing to a different song on a TV show
const TOPIC = "6-jF5O0FGlg"; // "Until Love Overflows", on s**t kingz - Topic
const FOUND: Candidate[] = [
  { songId: ROSES, duration: 369 },
  { songId: TV_CLIP, duration: 95 },
  { songId: TOPIC, duration: 214 },
];
const UNTIL_LOVE_OVERFLOWS = {
  platform: "YOUTUBE",
  title: "Until Love Overflows",
  artist: "s**t kingz",
} as const;
const url = (id: string) => [{ url: `https://www.youtube.com/watch?v=${id}` }];

let testDb: TestDb;
let matching: MatchingConcept;
let searches = 0;
let found: Candidate[] = FOUND;

beforeAll(async () => {
  testDb = await openTestDb();
}, 120_000);

beforeEach(async () => {
  await testDb.db.dropDatabase();
  searches = 0;
  found = FOUND;
  matching = new MatchingConcept(testDb.db, async () => {
    searches++;
    return found;
  });
});

afterAll(async () => {
  await testDb.close();
});

describe("Matching", () => {
  it("answers the first song the search found", async () => {
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    assert.deepStrictEqual(await matching._url({ match }), url(ROSES));
  });

  it("moves on to the next song when the answer is rejected, without searching again", async () => {
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    await matching.reject({ match, songId: ROSES });
    assert.deepStrictEqual(await matching._url({ match }), url(TV_CLIP));
    await matching.reject({ match, songId: TV_CLIP });
    assert.deepStrictEqual(await matching._url({ match }), url(TOPIC));
    assert.strictEqual(searches, 1);
  });

  it("gives the corrected answer to later finds", async () => {
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    await matching.reject({ match, songId: ROSES });
    const again = await matching.find(UNTIL_LOVE_OVERFLOWS);
    assert.strictEqual(again.match, match);
    assert.deepStrictEqual(await matching._url({ match }), url(TV_CLIP));
    assert.strictEqual(searches, 1);
  });

  it("has no answer once every song is rejected, and still doesn't search again", async () => {
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    for (const songId of [ROSES, TV_CLIP, TOPIC]) {
      await matching.reject({ match, songId });
    }
    assert.deepStrictEqual(await matching._url({ match }), []);
    await matching.find(UNTIL_LOVE_OVERFLOWS);
    assert.strictEqual(searches, 1);
  });

  it("doesn't skip the new answer when the old one is rejected twice", async () => {
    // a double click, or two people rejecting the same video
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    await matching.reject({ match, songId: ROSES });
    await matching.reject({ match, songId: ROSES });
    assert.deepStrictEqual(await matching._url({ match }), url(TV_CLIP));
  });

  it("never answers a rejected song, even one that wasn't the answer yet", async () => {
    const { match } = await matching.find(UNTIL_LOVE_OVERFLOWS);
    await matching.reject({ match, songId: TV_CLIP });
    assert.deepStrictEqual(await matching._url({ match }), url(ROSES));
    await matching.reject({ match, songId: ROSES });
    assert.deepStrictEqual(await matching._url({ match }), url(TOPIC));
  });

  it("changes nothing when the match is unknown", async () => {
    assert.deepStrictEqual(await matching.reject({ match: "no-such-match", songId: ROSES }), {
      match: "no-such-match",
    });
  });
});

describe("Matching by length", () => {
  // Spotify says "Until Love Overflows" is 3:31
  const WITH_LENGTH = { ...UNTIL_LOVE_OVERFLOWS, duration: 211 };

  it("skips songs more than 10 seconds longer or shorter than the song", async () => {
    const { match } = await matching.find(WITH_LENGTH);
    assert.deepStrictEqual(await matching._url({ match }), url(TOPIC));
  });

  it("counts a song up to 10 seconds longer or shorter, and no further", async () => {
    found = [
      { songId: "elevenOver1", duration: 222 },
      { songId: "elevenUnder", duration: 200 },
      { songId: "tenOver0001", duration: 221 },
      { songId: "tenUnder001", duration: 201 },
    ];
    const { match } = await matching.find(WITH_LENGTH);
    assert.deepStrictEqual(await matching._url({ match }), url("tenOver0001"));
    await matching.reject({ match, songId: "tenOver0001" });
    assert.deepStrictEqual(await matching._url({ match }), url("tenUnder001"));
    await matching.reject({ match, songId: "tenUnder001" });
    assert.deepStrictEqual(await matching._url({ match }), []);
  });

  it("skips a song whose length the platform didn't report", async () => {
    found = [{ songId: "liveStream1" }, { songId: TOPIC, duration: 214 }];
    const { match } = await matching.find(WITH_LENGTH);
    assert.deepStrictEqual(await matching._url({ match }), url(TOPIC));
  });

  it("has no answer when no song is the right length, and remembers that", async () => {
    found = [
      { songId: ROSES, duration: 369 },
      { songId: TV_CLIP, duration: 95 },
    ];
    const { match } = await matching.find(WITH_LENGTH);
    assert.deepStrictEqual(await matching._url({ match }), []);
    assert.strictEqual((await matching.find(WITH_LENGTH)).match, match);
    assert.strictEqual(searches, 1);
  });

  it("counts every song when the length is unknown, written as 0 or left out", async () => {
    const unknown = await matching.find({ ...UNTIL_LOVE_OVERFLOWS, duration: 0 });
    assert.deepStrictEqual(await matching._url(unknown), url(ROSES));
    assert.strictEqual((await matching.find(UNTIL_LOVE_OVERFLOWS)).match, unknown.match);
    assert.strictEqual(searches, 1);
  });

  it("answers each length separately, and remembers each", async () => {
    // a song of another length with the same title and artist may be another recording
    const withLength = await matching.find(WITH_LENGTH);
    const without = await matching.find(UNTIL_LOVE_OVERFLOWS);
    assert.notStrictEqual(withLength.match, without.match);
    assert.deepStrictEqual(await matching._url(withLength), url(TOPIC));
    assert.deepStrictEqual(await matching._url(without), url(ROSES));
    assert.strictEqual((await matching.find(WITH_LENGTH)).match, withLength.match);
    assert.strictEqual(searches, 2);
  });
});
