import { assemble, type LogSink } from "@mit-sdg/sync-engine/assembly";
import type { Db } from "mongodb";
import { composition as transposing } from "./compositions/Transposing.ts";
import { composition as sharingPlaylists } from "./compositions/SharingPlaylists.ts";
import { composition as sessions } from "./compositions/Sessions.ts";
import { composition as library } from "./compositions/Library.ts";
import { AuthenticatingConcept } from "./concepts/Authenticating.ts";
import { SessioningConcept } from "./concepts/Sessioning.ts";
import { PlaylistSharingConcept } from "./concepts/PlaylistSharing.ts";
import { MatchingConcept } from "./concepts/Matching.ts";
import { SongRegisteringConcept } from "./concepts/SongRegistering.ts";
import { PlaylistingConcept } from "./concepts/Playlisting.ts";
import { applicationConceptSet } from "./concepts.ts";
import { db } from "./db.ts";
import { CatalogSearchingConcept } from "./concepts/CatalogSearching.ts";
import { lookupSong, searchCatalog, searchSong } from "./platform-apis.ts";

// the Transposing reactions find the other platform's link, so register doesn't search itself
async function noMatch(): Promise<string | null> {
  return null;
}

// The app's endpoints. The browser host (src/main.ts) serves them under /api.
export const endpoints = { Sessions: sessions, Library: library };

export function buildApplication() {
  return buildApplicationOn(db, { composition: endpoints });
}

// The application's concepts and reactions on another database, plus whatever endpoints the
// caller brings. The sandbox (src/sandbox) runs it on a throwaway database with its own
// endpoints and a log of every action; tests pass the app's endpoints when they need them.
export function buildApplicationOn(
  database: Db,
  { composition = {}, ...options }: { composition?: Record<string, unknown>; logSink?: LogSink } = {},
) {
  return assemble({
    conceptSet: applicationConceptSet,
    instances: {
      Authenticating: new AuthenticatingConcept(database),
      Sessioning: new SessioningConcept(),
      SongRegistering: new SongRegisteringConcept(database, lookupSong, noMatch),
      Playlisting: new PlaylistingConcept(database),
      Matching: new MatchingConcept(database, searchSong),
      PlaylistSharing: new PlaylistSharingConcept(database),
      CatalogSearching: new CatalogSearchingConcept(database, searchCatalog, lookupSong),
    },
    composition: { Transposing: transposing, SharingPlaylists: sharingPlaylists, ...composition },
    // without this a failure only shows up as INTERNAL_ERROR
    rawFaultReporter: ({ error }) => console.error(error),
    ...options,
  });
}
