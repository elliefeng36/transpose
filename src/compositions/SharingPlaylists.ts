import { reaction, when } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";

const { Playlisting, PlaylistSharing } = concepts;

// A playlist and its share stay in step: they start together, end together, and have the same owner.

const InitializeSharing = reaction(({ owner, playlist }) =>
  when(Playlisting.create({ owner }).responds({ playlist }))
    .then(PlaylistSharing.startSharing({ playlist, owner })),
);

const EndSharing = reaction(({ owner, playlist }) =>
  when(Playlisting.delete({ playlist, owner }).responds({ playlist }))
    .then(PlaylistSharing.stopSharing({ playlist, owner })),
);

const FollowNewOwner = reaction(({ owner, newOwner, playlist }) =>
  when(PlaylistSharing.transfer({ playlist, owner, newOwner }).responds({ playlist }))
    .then(Playlisting.transfer({ playlist, owner, newOwner })),
);

export const composition = { InitializeSharing, EndSharing, FollowNewOwner };
