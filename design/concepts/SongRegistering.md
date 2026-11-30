# SongRegistering

## Purpose

Keep one record of every song users bring into the app, with its known links across platforms, so a song is known once and can be opened on whichever platform a listener prefers.

## Principle

A user pastes a song link from a platform supported by the application. The song is registered with that link and the metadata the platform reports. Pasting a known link again or registering a recording with an already known ISRC returns the existing song. The application can look up counterparts on any number of configured platforms. A user can also attach another link by hand. Users can search by part of the title or artist and ask for a link on a specific platform. Unregistering forgets the song and its links. Repeating it has no effect.

## Types

```types
external Platform
  An application-supplied identifier for a supported streaming service.
```

## State

```state
a set of Songs with
  a platform Platform
  a title String
  an artist String
  an optional isrc String
  an optional duration Number
  a default Link
  a links seq of Links
a set of Links with
  a platform Platform
  a songId String
  a url String
  unique platform and songId
Rule: the platform adapter identifies the platform and songId from a pasted link and builds its canonical url. Track identifiers are scoped to their platform.
Rule: default is the link the song was registered from, and platform is its platform; links are the song's other links.
Rule: duration is the song's length in seconds, as the first platform to report one gave it.
```

## Actions

```actions
register (link: String) : returns (song: Song)
  where link is not a recognized song link on a supported platform, or names a song the platform does not know
  then
    refuses BAD_LINK "That isn't a link to a song we can find."
  where link is already one of a song's links
  then
    returns song
  where the song at link has an isrc that a registered song already has
  then
    add a link for it to that song, and record the duration the platform reports if the song has none
    returns song
  where the song at link is new
  then
    add a new song with the link's platform, the title, artist, isrc, and duration the platform reports, and that link as its default
    for each configured counterpart lookup that returns a valid, unclaimed link, add that link to links
    returns song

addLink (song: Song, link: String) : returns (song: Song)
  where song is not in Songs
  then
    returns song
  where link is not a recognized song link on a supported platform, or names a song the platform does not know
  then
    refuses BAD_LINK "That isn't a link to a song we can find."
  where link is already one of some song's links
  then
    song is the one that already has the link
    returns song
  where link names a song the platform knows
  then
    add a link for it to song's links, and record the duration the platform reports if song has none
    returns song

unregister (song: Song) : returns (song: Song)
  where song is in Songs
  then
    remove song and its links
    returns song
  where song is not in Songs
  then
    returns song
```

## Queries

```queries
_record (id: String) : optional (song: Song)
  The stored song record for use by playlist actions.

_details (song: Song) : optional (platform: Platform, title: String, artist: String, isrc?: String, duration?: Number)
  No row when song is unknown. isrc and duration are absent when no platform reported them.
_links (song: Song) : many (platform: Platform, songId: String, url: String)
  The song's other links in the order they were added; none when song is unknown.
_link (song: Song, platform: Platform) : optional (url: String)
  The default if it is on platform, else the song's first other link on platform, if any.
_search (text: String) : many (song: Song, platform: Platform, title: String, artist: String)
  Songs whose title or artist contains text, case-insensitively, ordered by title. No rows for blank text.
```
