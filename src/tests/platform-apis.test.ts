import assert from "assert";
import { afterEach, describe, it, spyOn } from "bun:test";
import { RateLimited } from "../concepts/Matching.ts";
import { lookupSong, searchSong } from "../platform-apis.ts";

// fetch answers with these responses in order, and records which URLs were asked for
let asked: URL[] = [];
let fetchSpy: { mockRestore(): void } | undefined;
function answer(...responses: Response[]) {
  fetchSpy?.mockRestore();
  asked = [];
  const fakeFetch = async (input: string | URL | Request) => {
    asked.push(new URL(input instanceof Request ? input.url : String(input)));
    const next = responses.shift();
    if (next === undefined) throw new Error(`unexpected fetch of ${input}`);
    return next;
  };
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation(fakeFetch as typeof fetch);
}

const json = (status: number, body: unknown) => Response.json(body, { status });
const text = (status: number) => new Response("", { status });
const where = (url: URL) => url.origin + url.pathname;

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = undefined;
});

describe("lookupSong on YouTube", () => {
  const listed = (title: string, channelTitle: string, duration?: string) => ({
    items: [{ snippet: { title, channelTitle }, ...(duration ? { contentDetails: { duration } } : {}) }],
  });

  it("reads the title, channel, and length from videos.list", async () => {
    answer(json(200, listed("Katy Perry - Roar (Official)", "KatyPerryVEVO", "PT4M30S")));
    assert.deepStrictEqual(await lookupSong("YOUTUBE", "CevxZvSJLk8"), {
      title: "Roar",
      artist: "Katy Perry",
      duration: 270,
    });
    assert.strictEqual(asked.length, 1);
    const [url] = asked;
    assert.strictEqual(where(url!), "https://www.googleapis.com/youtube/v3/videos");
    assert.strictEqual(url!.searchParams.get("id"), "CevxZvSJLk8");
    assert.strictEqual(url!.searchParams.get("part"), "snippet,contentDetails");
  });

  it("takes the artist from a Topic channel's name", async () => {
    answer(json(200, listed("Mr. Brightside", "The Killers - Topic", "PT3M43S")));
    assert.deepStrictEqual(await lookupSong("YOUTUBE", "topicAudio1"), {
      title: "Mr. Brightside",
      artist: "The Killers",
      duration: 223,
    });
  });

  it("leaves the length out when the video has none, like a live stream", async () => {
    answer(json(200, listed("Lofi Radio", "Lofi Girl", "P0D")));
    assert.deepStrictEqual(await lookupSong("YOUTUBE", "jfKfPfyJRdk"), {
      title: "Lofi Radio",
      artist: "Lofi Girl",
    });
  });

  it("returns null for a video videos.list doesn't have, such as a removed or private one", async () => {
    answer(json(200, { items: [] }));
    assert.strictEqual(await lookupSong("YOUTUBE", "privateVid1"), null);
    assert.strictEqual(asked.length, 1);
  });

  it("falls back to oEmbed, without the API key, when videos.list fails", async () => {
    // out of quota, a missing or bad key, or YouTube having trouble
    const failures = [
      () => json(403, { error: { errors: [{ reason: "quotaExceeded" }] } }),
      () => json(400, { error: { errors: [{ reason: "keyInvalid" }] } }),
      () => json(503, {}),
    ];
    for (const failure of failures) {
      answer(
        failure(),
        json(200, {
          title: "The Killers - Mr. Brightside (Official Music Video)",
          author_name: "TheKillersVEVO",
        }),
      );
      assert.deepStrictEqual(await lookupSong("YOUTUBE", "gGdGFtwCNBE"), {
        title: "Mr. Brightside",
        artist: "The Killers",
      });
      assert.strictEqual(asked.length, 2);
      const oembed = asked[1]!;
      assert.strictEqual(where(oembed), "https://www.youtube.com/oembed");
      assert.strictEqual(oembed.searchParams.get("url"), "https://www.youtube.com/watch?v=gGdGFtwCNBE");
      assert.strictEqual(oembed.searchParams.get("format"), "json");
      assert.strictEqual(oembed.searchParams.has("key"), false);
    }
  });

  it("returns null when videos.list fails and oEmbed says there's no such video", async () => {
    for (const status of [400, 404]) {
      answer(json(503, {}), text(status));
      assert.strictEqual(await lookupSong("YOUTUBE", "aaaaaaaaaaa"), null, `status ${status}`);
    }
  });

  it("reports the quota when oEmbed can't describe the video either", async () => {
    // seen live: oEmbed answers 401 when embedding is disabled and 403 for a private video
    answer(json(403, { error: { errors: [{ reason: "quotaExceeded" }] } }), text(401));
    await assert.rejects(lookupSong("YOUTUBE", "noEmbedVid1"), RateLimited);
  });
});

describe("searchSong on YouTube", () => {
  const video = (videoId: string, channelTitle: string) => ({ id: { videoId }, snippet: { channelTitle } });
  // what videos.list says about each video's length, in any order
  const lengths = (...videos: Array<[string, string]>) =>
    json(200, { items: videos.map(([id, duration]) => ({ id, contentDetails: { duration } })) });

  it("puts the artist's Topic upload first, then the artist's VEVO upload, then YouTube's order", async () => {
    answer(
      json(200, {
        items: [
          video("fanCover001", "Some Fan"),
          video("gGdGFtwCNBE", "TheKillersVEVO"),
          video("topicAudio1", "The Killers - Topic"),
          video("liveClip001", "BBC Music"),
        ],
      }),
      lengths(
        ["liveClip001", "PT4M2S"],
        ["topicAudio1", "PT3M43S"],
        ["gGdGFtwCNBE", "PT3M48S"],
        ["fanCover001", "PT3M40S"],
      ),
    );
    assert.deepStrictEqual(await searchSong("YOUTUBE", "Mr. Brightside", "The Killers"), [
      { songId: "topicAudio1", duration: 223 },
      { songId: "gGdGFtwCNBE", duration: 228 },
      { songId: "fanCover001", duration: 220 },
      { songId: "liveClip001", duration: 242 },
    ]);
    assert.strictEqual(asked[0]!.searchParams.get("maxResults"), "10");
    // one videos.list call for every result's length
    assert.strictEqual(where(asked[1]!), "https://www.googleapis.com/youtube/v3/videos");
    assert.strictEqual(asked[1]!.searchParams.get("part"), "contentDetails");
    assert.strictEqual(asked[1]!.searchParams.get("id"), "topicAudio1,gGdGFtwCNBE,fanCover001,liveClip001");
  });

  it("leaves out the length of a video that has none, like a live stream", async () => {
    answer(
      json(200, { items: [video("liveNow0001", "Some Radio"), video("topicAudio1", "The Killers - Topic")] }),
      lengths(["liveNow0001", "P0D"], ["topicAudio1", "PT3M43S"]),
    );
    assert.deepStrictEqual(await searchSong("YOUTUBE", "Mr. Brightside", "The Killers"), [
      { songId: "topicAudio1", duration: 223 },
      { songId: "liveNow0001" },
    ]);
  });

  it("keeps YouTube's order for other artists' Topic and VEVO uploads", async () => {
    // seen live: a search for s**t kingz answered Outkast's "Roses" because it was on OutkastVEVO
    answer(
      json(200, {
        items: [
          video("5N-adb030jI", "DayDay.公式"),
          video("gWju37TZfo0", "OutkastVEVO"),
          video("otherTopic1", "Someone Else - Topic"),
          video("6-jF5O0FGlg", "s**t kingz - Topic"),
        ],
      }),
      lengths(
        ["5N-adb030jI", "PT1M35S"],
        ["gWju37TZfo0", "PT6M9S"],
        ["otherTopic1", "PT2M"],
        ["6-jF5O0FGlg", "PT3M34S"],
      ),
    );
    const found = await searchSong("YOUTUBE", "Until Love Overflows", "s**t kingz");
    assert.deepStrictEqual(
      found.map((candidate) => candidate.songId),
      ["6-jF5O0FGlg", "5N-adb030jI", "gWju37TZfo0", "otherTopic1"],
    );
  });

  it("returns nothing when YouTube finds nothing", async () => {
    answer(json(200, { items: [] }));
    assert.deepStrictEqual(await searchSong("YOUTUBE", "愛が呆れ果てるまで", "s**t kingz"), []);
    assert.strictEqual(asked.length, 1); // no lengths to ask for
  });

  it("reports the quota when there's none left to ask for the lengths", async () => {
    answer(
      json(200, { items: [video("topicAudio1", "The Killers - Topic")] }),
      json(403, { error: { errors: [{ reason: "quotaExceeded" }] } }),
    );
    await assert.rejects(searchSong("YOUTUBE", "Mr. Brightside", "The Killers"), RateLimited);
  });
});

describe("searchSong on Spotify", () => {
  it("answers each track with its length, skipping holes in the list", async () => {
    fetchSpy?.mockRestore();
    asked = [];
    const fakeFetch = async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      asked.push(url);
      if (url.hostname === "accounts.spotify.com") return json(200, { access_token: "token", expires_in: 3600 });
      return json(200, {
        tracks: {
          items: [
            { id: "08uHhxF3b1tUi9mmUhKHZj", duration_ms: 199_493 },
            null,
            { id: "noLength00000000000000" },
          ],
        },
      });
    };
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(fakeFetch as typeof fetch);
    assert.deepStrictEqual(await searchSong("SPOTIFY", "Maria", "Marni Nixon"), [
      { songId: "08uHhxF3b1tUi9mmUhKHZj", duration: 199 },
      { songId: "noLength00000000000000" },
    ]);
    const search = asked.find((url) => url.pathname === "/v1/search")!;
    assert.strictEqual(search.searchParams.get("limit"), "10");
    assert.strictEqual(search.searchParams.get("q"), "track:Maria artist:Marni Nixon");
  });
});
