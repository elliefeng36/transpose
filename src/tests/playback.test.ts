import { describe, expect, test } from "bun:test";
import type { PlaylistPage, Song } from "../web/api.ts";
import {
  queueOf,
  started,
  stepped,
  synced,
  type Queue,
  type State,
} from "../web/playback.ts";

const inOrder = { shuffle: false, repeat: false, automatic: false };

const song = (id: string): Song => ({
  _id: id,
  platform: "SPOTIFY",
  title: id,
  artist: "Someone",
  default: {
    platform: "SPOTIFY",
    songId: id,
    url: `https://open.spotify.com/track/${id}`,
  },
  links: [],
});
const roadTrip: Queue = {
  playlist: "road-trip",
  title: "Road Trip",
  canAdd: true,
  songs: [song("a"), song("b"), song("c")],
};
const longer: Queue = { ...roadTrip, songs: [...roadTrip.songs, song("d")] };
const rainSongs: Queue = {
  playlist: "rain",
  title: "Rain songs!",
  canAdd: false,
  songs: [song("x")],
};
const playingB: State = {
  queue: roadTrip,
  song: "b",
  override: "YOUTUBE",
  revision: 2,
};

test("queueOf keeps the page's songs in order", () => {
  const page: PlaylistPage = {
    playlist: "road-trip",
    title: "Road Trip",
    owner: "sam",
    canAdd: true,
    canRemove: false,
    members: [{ member: "sam", canAdd: true, canRemove: true }],
    songs: roadTrip.songs.map((song) => ({ song })),
  };
  expect(queueOf("road-trip", page)).toEqual(roadTrip);
});

describe("started", () => {
  test("plays the song, keeping the dock's player choice within the same playlist", () => {
    expect(started(null, roadTrip, "a")).toEqual({
      queue: roadTrip,
      song: "a",
      override: null,
      revision: 0,
    });
    expect(started(playingB, longer, "d")).toEqual({
      ...playingB,
      queue: longer,
      song: "d",
    });
  });

  test("starts another playlist afresh", () => {
    expect(started(playingB, rainSongs, "x")).toEqual({
      queue: rainSongs,
      song: "x",
      override: null,
      revision: 0,
    });
  });
});

describe("synced", () => {
  test("follows the playing playlist's songs", () => {
    expect(synced(playingB, longer)).toEqual({ ...playingB, queue: longer });
  });

  test("stops when the playing song is gone", () => {
    const without = {
      ...roadTrip,
      songs: roadTrip.songs.filter(({ _id }) => _id !== "b"),
    };
    expect(synced(playingB, without)).toBeNull();
  });

  test("ignores another playlist, and nothing playing", () => {
    expect(synced(playingB, rainSongs)).toBe(playingB);
    expect(synced(null, roadTrip)).toBeNull();
  });

  test("counts a read made for a link added from the dock", () => {
    expect(synced(playingB, roadTrip, true)).toEqual({
      ...playingB,
      revision: 3,
    });
  });
});

describe("stepped", () => {
  const playingA = { ...playingB, song: "a" };
  const playingC = { ...playingB, song: "c" };
  const playingX: State = { ...playingB, queue: rainSongs, song: "x" };
  const ended = { ...inOrder, automatic: true };
  const shuffled = { ...inOrder, shuffle: true };

  test("steps through the playlist in order and wraps when stepped by hand", () => {
    expect(stepped(playingB, 1, inOrder)?.song).toBe("c");
    expect(stepped(playingC, 1, inOrder)?.song).toBe("a");
    expect(stepped(playingA, -1, inOrder)?.song).toBe("c");
  });

  test("stops at the end when a song ends by itself, unless repeating", () => {
    expect(stepped(playingC, 1, ended)).toBeNull();
    expect(stepped(playingC, 1, { ...ended, repeat: true })?.song).toBe("a");
    expect(stepped(playingB, 1, ended)?.song).toBe("c");
  });

  test("shuffles to a different song, and keeps going past the end", () => {
    expect(stepped(playingA, 1, shuffled, () => 0.5)?.song).toBe("b");
    let draws = 0;
    const redraw = () => (draws++ === 0 ? 0.9 : 0.5);
    expect(
      stepped(playingC, 1, { ...shuffled, automatic: true }, redraw)?.song,
    ).toBe("b");
  });

  test("plays one song over by hand, but lets it end", () => {
    expect(stepped(playingX, 1, shuffled, () => 0.5)?.song).toBe("x");
    expect(stepped(playingX, 1, { ...shuffled, automatic: true })).toBeNull();
  });

  test("has nowhere to go in an empty playlist, or when nothing plays", () => {
    const empty = { ...playingB, queue: { ...roadTrip, songs: [] } };
    expect(stepped(empty, 1, inOrder)).toBeNull();
    expect(stepped(null, 1, inOrder)).toBeNull();
  });
});
