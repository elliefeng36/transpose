import { conceptSet, registerConcept } from "@mit-sdg/sync-engine/assembly";
import authenticatingSpec from "@design/concepts/Authenticating.md" with { type: "text" };
import sessioningSpec from "@design/concepts/Sessioning.md" with { type: "text" };
import { AuthenticatingConcept, InvalidCredentials, UsernameTaken } from "./concepts/Authenticating.ts";
import { SessioningConcept } from "./concepts/Sessioning.ts";
import songRegisteringSpec from "@design/concepts/SongRegistering.md" with { type: "text" };
import playlistingSpec from "@design/concepts/Playlisting.md" with { type: "text" };
import { BadLink, SongRegisteringConcept, type Song } from "./concepts/SongRegistering.ts";
import {
  PlaylistingConcept,
  NotOwner,
  PlaylistExists,
  PlaylistNotFound,
  SongInPlaylist,
  SongNotInPlaylist,
} from "./concepts/Playlisting.ts";
import matchingSpec from "@design/concepts/Matching.md" with { type: "text" };
import { MatchingConcept } from "./concepts/Matching.ts";
import playlistSharingSpec from "@design/concepts/PlaylistSharing.md" with { type: "text" };
import { PlaylistSharingConcept, SharingDenied } from "./concepts/PlaylistSharing.ts";
import catalogSearchingSpec from "@design/concepts/CatalogSearching.md" with { type: "text" };
import { BlankSearch, CatalogSearchingConcept, NotASong } from "./concepts/CatalogSearching.ts";
import type { Platform } from "./link-parsing-utils.ts";

const authenticating = registerConcept({
  class: AuthenticatingConcept,
  spec: authenticatingSpec,
  refusals: { INVALID_CREDENTIALS: InvalidCredentials, USERNAME_TAKEN: UsernameTaken },
});

const sessioning = registerConcept({ class: SessioningConcept, spec: sessioningSpec });

const sharing = registerConcept({
  class: PlaylistSharingConcept,
  spec: playlistSharingSpec,
  refusals: { SHARING_DENIED: SharingDenied },
});

const songRegistering = registerConcept({
  class: SongRegisteringConcept,
  spec: songRegisteringSpec,
  refusals: { BAD_LINK: BadLink },
});

const playlisting = registerConcept({
  class: PlaylistingConcept,
  spec: playlistingSpec,
  refusals: {
    PLAYLIST_EXISTS: PlaylistExists,
    PLAYLIST_NOT_FOUND: PlaylistNotFound,
    SONG_IN_PLAYLIST: SongInPlaylist,
    SONG_NOT_IN_PLAYLIST: SongNotInPlaylist,
    NOT_OWNER: NotOwner,
  },
});
const matching = registerConcept({
  class: MatchingConcept,
  spec: matchingSpec,
});

const catalogSearching = registerConcept({
  class: CatalogSearchingConcept,
  spec: catalogSearchingSpec,
  refusals: { BLANK_SEARCH: BlankSearch, BAD_LINK: NotASong },
});

export const applicationConceptSet = conceptSet({
  Authenticating: authenticating,
  Sessioning: sessioning,
  SongRegistering: songRegistering,
  Playlisting: playlisting,
  Matching: matching,
  PlaylistSharing: sharing,
  CatalogSearching: catalogSearching,
}, {
  // A playlist keeps a copy of each song's record; its id lets a read get the song's current one.
  songIdOf: ({ song }: { song: Song }) => song._id,
  // A song from one platform is looked for on the other.
  otherPlatform: ({ platform }: { platform: Platform }): Platform =>
    platform === "SPOTIFY" ? "YOUTUBE" : "SPOTIFY",
});

export const { concepts, computations } = applicationConceptSet;
