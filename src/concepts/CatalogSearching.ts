import type { Collection, Db } from "mongodb";
import { originalLink } from "../link-parsing-utils.ts";

export class BlankSearch extends Error {}

/** Thrown by the catalog search when Spotify says to slow down; until is when it may be asked again. */
export class SlowDown extends Error {
  constructor(readonly until: Date) {
    super(`Spotify asked to slow down until ${until.toISOString()}`);
  }
}

/** One track the catalog search found. duration is in whole seconds. */
export type CatalogTrack = {
  songId: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
};

type Result = CatalogTrack & { url: string };

type Search = {
  _id: string;
  text: string;
  results: Result[]; // best first
  searchedAt: Date;
  settled: boolean; // false only when the search failed, so the next one for this text asks again
};

type Pause = { _id: "spotify"; until: Date };

const DAY = 24 * 60 * 60 * 1000;

// "  Memory   CATS " and "memory cats" are the same search
function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export class CatalogSearchingConcept {
  private readonly searches: Collection<Search>;
  private readonly pauses: Collection<Pause>;

  // catalog: the tracks Spotify's search finds for text, best first; empty when it has none.
  // It throws SlowDown when Spotify says to slow down, or any other error when the call fails.
  constructor(
    db: Db,
    private readonly catalog: (text: string) => Promise<CatalogTrack[]>,
    private readonly clock: () => Date = () => new Date(),
    private readonly freshSearch: () => string = () => crypto.randomUUID(),
  ) {
    this.searches = db.collection<Search>("catalogSearching.searches");
    this.pauses = db.collection<Pause>("catalogSearching.pauses");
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

  async _results({ search: id }: { search: string }) {
    const search = await this.searches.findOne({ _id: id });
    if (search === null) return [];
    return search.results.map(({ songId, url, title, artist, album, duration }) => ({
      songId,
      url,
      title,
      artist,
      album,
      duration,
    }));
  }
}
