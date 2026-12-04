import type { Collection, Db } from "mongodb";
import { originalLink, type Platform } from "../link-parsing-utils.ts";

/** Thrown by a search when the platform's quota or rate limit is used up. */
export class RateLimited extends Error {
  constructor(
    readonly platform: Platform,
    readonly until: Date,
  ) {
    super(`${platform} is rate limited until ${until.toISOString()}`);
  }
}

/** One song a platform search found. duration is its length in whole seconds, when the platform said. */
export type Candidate = { songId: string; duration?: number };

/**
 * How far apart, in seconds, two lengths can be and still be the same song. The same recording
 * can be a second or two longer on one platform; a music video with an intro, a live version, or
 * a different song usually differs by more.
 */
export const LENGTH_TOLERANCE = 10;

type Match = {
  _id: string;
  platform: Platform;
  title: string;
  artist: string;
  duration?: number; // the length of the song being matched, when the caller knew it
  candidates: string[]; // what the search found, best first, without the ones whose length is wrong
  rejected: string[]; // candidates someone said are the wrong song
  songId?: string; // the first candidate that isn't rejected
  settled: boolean;
};

type Pause = { _id: Platform; until: number };

export class MatchingConcept {
  private readonly matches: Collection<Match>;
  private readonly pauses: Collection<Pause>;

  // search: the platform's songs that fit best, best first, with their lengths; empty when it has none.
  // It throws RateLimited when the quota is used up, or any other error when the call fails.
  constructor(
    db: Db,
    private readonly search: (
      platform: Platform,
      title: string,
      artist: string,
    ) => Promise<Candidate[]>,
    private readonly clock: () => Date = () => new Date(),
    private readonly freshMatch: () => string = () => crypto.randomUUID(),
  ) {
    this.matches = db.collection<Match>("matching.matches");
    this.pauses = db.collection<Pause>("matching.pauses");
  }

  // duration is the song's length in seconds. Without one (absent, or 0 for "unknown"), every
  // candidate counts; with one, only candidates within LENGTH_TOLERANCE of it do.
  async find({
    platform,
    title,
    artist,
    duration,
  }: {
    platform: Platform;
    title: string;
    artist: string;
    duration?: number | null;
  }) {
    const length = typeof duration === "number" && duration > 0 ? duration : undefined;
    // a song of another length is a different question, even with the same title and artist
    const known = await this.matches.findOne({
      platform,
      title,
      artist,
      duration: length ?? { $exists: false },
      settled: true,
    });
    if (known !== null) return { match: known._id };

    const match: Match = {
      _id: this.freshMatch(),
      platform,
      title,
      artist,
      candidates: [],
      rejected: [],
      settled: true,
    };
    if (length !== undefined) match.duration = length;
    const now = this.clock().getTime();
    const pause = await this.pauses.findOne({ _id: platform });
    if (pause !== null && now < pause.until) {
      // out of quota: don't call the platform at all until it resets
      match.settled = false;
    } else {
      try {
        const found = await this.search(platform, title, artist);
        match.candidates = found
          .filter((candidate) => sameLength(length, candidate.duration))
          .map((candidate) => candidate.songId);
        const best = match.candidates[0];
        if (best !== undefined) match.songId = best;
      } catch (error) {
        match.settled = false;
        if (error instanceof RateLimited) {
          await this.pauses.updateOne(
            { _id: platform },
            { $set: { until: error.until.getTime() } },
            { upsert: true },
          );
        } else {
          // a one-off failure (network, 5xx): leave it unsettled so the next ask retries
          console.error(error);
        }
      }
    }
    await this.matches.insertOne(match);
    return { match: match._id };
  }

  // "That was the wrong song." The match moves on to the next candidate its search found, so this
  // never searches. Naming the song makes a repeated reject harmless: once the match has moved on,
  // rejecting the old song again leaves the new answer alone.
  async reject({ match: id, songId }: { match: string; songId: string }) {
    const match = await this.matches.findOne({ _id: id });
    if (match === null) return { match: id };
    const rejected = match.rejected.includes(songId) ? match.rejected : [...match.rejected, songId];
    const next = match.candidates.find((candidate) => !rejected.includes(candidate));
    if (next === undefined) {
      await this.matches.updateOne({ _id: id }, { $set: { rejected }, $unset: { songId: "" } });
    } else {
      await this.matches.updateOne({ _id: id }, { $set: { rejected, songId: next } });
    }
    return { match: id };
  }

  async _url({ match: id }: { match: string }) {
    const match = await this.matches.findOne({ _id: id });
    if (match === null || match.songId === undefined) return [];
    return [{ url: originalLink(match.platform, match.songId) }];
  }
}

// With no length to go by, any candidate could be the song. With one, a candidate whose length
// the platform didn't report can't be checked, so it doesn't count.
function sameLength(length: number | undefined, candidate: number | undefined): boolean {
  if (length === undefined) return true;
  return candidate !== undefined && Math.abs(candidate - length) <= LENGTH_TOLERANCE;
}
