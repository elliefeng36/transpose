import type { Collection, Db } from "mongodb";
import { originalLink, parseSongLink, type Platform } from "../link-parsing-utils.ts";

export class BlankSearch extends Error {}

/** Refused by lookup when the link isn't to a song, or the platform doesn't have the song. */
export class NotASong extends Error {}

/** Thrown by the catalog search when Spotify says to slow down; until is when it may be asked again. */
export class SlowDown extends Error {
  constructor(readonly until: Date) {
    super(`Spotify asked to slow down until ${until.toISOString()}`);
  }
}

/** One track the catalog search found. duration is in whole seconds; art is its album cover's link, or "". */
export type CatalogTrack = {
  songId: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  art: string;
};

/** What a platform says about one of its songs. duration is in whole seconds, when it said. */
export type SongDetails = { title: string; artist: string; duration?: number };

type Result = CatalogTrack & { url: string };

type Search = {
  _id: string;
  text: string;
  results: Result[]; // best first
  searchedAt: Date;
  settled: boolean; // false only when the search failed, so the next one for this text asks again
};

type Pause = { _id: "spotify"; until: Date };

type Lookup = {
  _id: string;
  platform: Platform;
  songId: string;
  title: string;
  artist: string;
  duration?: number;
  lookedUpAt: Date;
};

const DAY = 24 * 60 * 60 * 1000;

// "  Memory   CATS " and "memory cats" are the same search
function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export class CatalogSearchingConcept {
  private readonly searches: Collection<Search>;
  private readonly pauses: Collection<Pause>;
  private readonly lookups: Collection<Lookup>;

  // catalog: the tracks Spotify's search finds for text, best first; empty when it has none.
  // It throws SlowDown when Spotify says to slow down, or any other error when the call fails.
  // details: what a platform says about one of its songs, or null when it doesn't have it.
  constructor(
    db: Db,
    private readonly catalog: (text: string) => Promise<CatalogTrack[]>,
    private readonly details: (platform: Platform, songId: string) => Promise<SongDetails | null>,
    private readonly clock: () => Date = () => new Date(),
    private readonly freshSearch: () => string = () => crypto.randomUUID(),
  ) {
    this.searches = db.collection<Search>("catalogSearching.searches");
    this.pauses = db.collection<Pause>("catalogSearching.pauses");
    this.lookups = db.collection<Lookup>("catalogSearching.lookups");
  }

  async search({ text: typed }: { text: string }) {
    const text = normalize(typed);
    if (text === "") {
      throw new BlankSearch("Type part of a song's title or artist to search for.");
    }

    const now = this.clock();
    // a day-old search is forgotten, so the next one sees what the catalog has gained since
    await this.searches.deleteMany({ searchedAt: { $lte: new Date(now.getTime() - DAY) } });
    await this.pauses.deleteMany({ until: { $lte: now } });

    const known = await this.searches.findOne({ text, settled: true });
    if (known !== null) return { search: known._id };

    const search: Search = { _id: this.freshSearch(), text, results: [], searchedAt: now, settled: true };
    const pause = await this.pauses.findOne({ _id: "spotify" });
    if (pause !== null) {
      // Spotify asked us to wait: don't call it at all until then
      search.settled = false;
    } else {
      try {
        const tracks = await this.catalog(text);
        search.results = tracks.map((track) => ({ ...track, url: originalLink("SPOTIFY", track.songId) }));
      } catch (error) {
        search.settled = false;
        if (error instanceof SlowDown) {
          await this.pauses.updateOne({ _id: "spotify" }, { $set: { until: error.until } }, { upsert: true });
        } else {
          // a one-off failure (network, 5xx): leave it unsettled so the next search retries
          console.error(error);
        }
      }
    }
    await this.searches.insertOne(search);
    return { search: search._id };
  }

  // Which song a pasted link names, without bringing it into the app. A day-old lookup is
  // forgotten like a search. A failed call to the platform throws and leaves nothing behind.
  async lookup({ link }: { link: string }) {
    const ref = parseSongLink(link);
    if (ref === null) throw new NotASong("That isn't a link to a song we can find.");

    const now = this.clock();
    await this.lookups.deleteMany({ lookedUpAt: { $lte: new Date(now.getTime() - DAY) } });
    const known = await this.lookups.findOne({ platform: ref.platform, songId: ref.songId });
    if (known !== null) return { lookup: known._id };

    const details = await this.details(ref.platform, ref.songId);
    if (details === null) throw new NotASong("That isn't a link to a song we can find.");
    const lookup: Lookup = {
      _id: this.freshSearch(),
      platform: ref.platform,
      songId: ref.songId,
      title: details.title,
      artist: details.artist,
      lookedUpAt: now,
    };
    if (details.duration !== undefined) lookup.duration = details.duration;
    await this.lookups.insertOne(lookup);
    return { lookup: lookup._id };
  }

  async _results({ search: id }: { search: string }) {
    const search = await this.searches.findOne({ _id: id });
    if (search === null) return [];
    return search.results.map(({ songId, url, title, artist, album, duration, art }) => ({
      songId,
      url,
      title,
      artist,
      album,
      duration,
      art: art ?? "", // searches kept from before covers were recorded have none
    }));
  }

  async _lookup({ lookup: id }: { lookup: string }) {
    const lookup = await this.lookups.findOne({ _id: id });
    if (lookup === null) return [];
    return [
      {
        platform: lookup.platform,
        songId: lookup.songId,
        url: originalLink(lookup.platform, lookup.songId),
        title: lookup.title,
        artist: lookup.artist,
        duration: lookup.duration ?? 0,
      },
    ];
  }
}
