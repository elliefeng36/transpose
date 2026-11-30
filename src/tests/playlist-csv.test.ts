import { expect, test } from "bun:test";
import { parsePlaylistCsv } from "../web/playlist-csv.ts";

const spotify = "https://open.spotify.com/track/003vvx7Niy0yvhvHt4a68B";
const youtube = "https://www.youtube.com/watch?v=gGdGFtwCNBE";
const youtubeHeader = '"Title","Thumbnail url","Video url"';

test("YouTube CSV handles quoted metadata and skips missing videos in file order", () => {
  const second = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  const csv = [
    "\uFEFF" + youtubeHeader,
    `"Song, Part ""II""","","${youtube}"`,
    '"Missing","",""',
    `"Title\nwith a second line","","${second}"`,
  ].join("\r\n");
  expect(parsePlaylistCsv(csv)).toEqual({ links: [youtube, second], skipped: 1 });
});

test("imports Exportify track URIs and skips other Spotify items", () => {
  const csv = [
    '"Track URI","Track Name","Artist Name(s)"',
    '"spotify:track:003vvx7Niy0yvhvHt4a68B","First track","Artist"',
    '"spotify:episode:003vvx7Niy0yvhvHt4a68B","Podcast","Host"',
  ].join("\r\n");
  expect(parsePlaylistCsv(csv)).toEqual({ links: [spotify], skipped: 1 });
});

test("imports video URLs and deduplicates equivalent YouTube links", () => {
  const csv = [
    youtubeHeader,
    '"First video","https://i.ytimg.com/example","https://youtu.be/gGdGFtwCNBE"',
    `"Repeat","","${youtube}&list=PL123"`,
  ].join("\n");
  expect(parsePlaylistCsv(csv)).toEqual({ links: [youtube], skipped: 1 });
});

test("rejects malformed or unsupported files before creating a playlist", () => {
  expect(() => parsePlaylistCsv("title,artist\nSong,Artist")).toThrow("Choose a playlist CSV");
  expect(() => parsePlaylistCsv(youtubeHeader + '\n"bad quote')).toThrow("malformed CSV");
  expect(() => parsePlaylistCsv(youtubeHeader)).toThrow("No supported");
});
