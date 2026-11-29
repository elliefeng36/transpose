# Transpose application types

People are identified by their Authenticating account, whose reference is the account's username. A session's subject, a playlist's owner, the person who added a song, and every sharing member, inviter, and invitee are that same account reference, so a request can never act as anyone but the account its session belongs to.

```instances
instantiate Authenticating

instantiate Sessioning with
  User is Authenticating.Account

instantiate SongRegistering

instantiate Playlisting with
  User is Authenticating.Account
  Song is SongRegistering.Song

instantiate Matching

instantiate PlaylistSharing with
  User is Authenticating.Account
  Playlist is Playlisting.Playlist

instantiate CatalogSearching
```
