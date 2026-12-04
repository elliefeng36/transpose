# Transpose application types

People are identified by their Authenticating account, whose reference is the account's username. A session's subject, a playlist's owner, the person who added a song, and every sharing member, inviter, and invitee are that same account reference, so a request can never act as anyone but the account its session belongs to.

SongRegistering, Matching, and CatalogSearching use the same platform identifiers. The application chooses the supported services and supplies their link and search adapters. The current implementation provides Spotify and YouTube.

```types
concrete Platform
  The identity of a streaming service configured by the application.
```

```instances
instantiate Authenticating

instantiate Sessioning with
  User is Authenticating.Account

instantiate SongRegistering with
  Platform is Platform

instantiate Playlisting with
  User is Authenticating.Account
  Song is SongRegistering.Song

instantiate Matching with
  Platform is Platform

instantiate PlaylistSharing with
  User is Authenticating.Account
  Playlist is Playlisting.Playlist

instantiate CatalogSearching with
  Platform is Platform
```
