// Song lengths as notes, and the links the players need.
import type { Song } from "./api.ts";

export type Platform = "SPOTIFY" | "YOUTUBE";

// Each note shape stands for a song length; a song gets the one nearest its own length.
const NOTES = [
  { seconds: 30, glyph: "\u{1D161}", name: "sixteenth note" },
  { seconds: 60, glyph: "\u{1D160}", name: "eighth note" },
  { seconds: 120, glyph: "\u{1D15F}", name: "quarter note" },
  { seconds: 240, glyph: "\u{1D15E}", name: "half note" },
  { seconds: 480, glyph: "\u{1D15D}", name: "whole note" },
] as const;

export function noteFor(seconds: number | undefined) {
  if (seconds === undefined) return NOTES[2];
  let best: (typeof NOTES)[number] = NOTES[0];
  for (const note of NOTES) {
    if (Math.abs(note.seconds - seconds) < Math.abs(best.seconds - seconds))
      best = note;
  }
  return best;
}

export function formatLength(seconds: number | undefined) {
  if (seconds === undefined) return "";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function totalLength(songs: Song[]) {
  const seconds = songs.reduce((sum, song) => sum + (song.duration ?? 0), 0);
  if (seconds === 0) return "";
  const minutes = Math.round(seconds / 60);
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

/** The song's id on a platform: its default link if that's the platform, else its first other link there. */
export function songIdOn(song: Song, platform: Platform) {
  return [song.default, ...song.links].find(
    (link) => link.platform === platform,
  )?.songId;
}

export function otherPlatform(platform: Platform): Platform {
  return platform === "SPOTIFY" ? "YOUTUBE" : "SPOTIFY";
}

export function platformName(platform: Platform) {
  return platform === "SPOTIFY" ? "Spotify" : "YouTube";
}

/** A pasted Spotify or YouTube link, as opposed to search text. */
export function linkPlatform(text: string): Platform | null {
  const trimmed = text.trim();
  if (
    /^(https?:\/\/)?(open\.)?spotify\.com\//i.test(trimmed) ||
    /^spotify:track:/i.test(trimmed)
  )
    return "SPOTIFY";
  if (
    /^(https?:\/\/)?((www|m|music)\.)?(youtube\.com|youtu\.be)\//i.test(trimmed)
  )
    return "YOUTUBE";
  return null;
}
