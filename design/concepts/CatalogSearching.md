# CatalogSearching

## Purpose

Let people find songs in Spotify's catalog by typing part of a title or artist, including songs nobody has brought into the app yet, and tell them which song a pasted link names before they bring it in. Remember each answer for a while so asking the same thing again doesn't ask the platform again.

## Principle

Someone types "memory cats" to look for a song. Spotify's catalog is searched, and the search keeps the tracks it found, best first, each with its title, artist, album, length, album cover, and link. Among them are the Broadway cast's "Memory" and Jennifer Hudson's, told apart by their albums. Typing "Memory  Cats" a minute later returns the same search without asking Spotify again, because case and extra spaces don't change what was typed. A day after a search, it is forgotten, so the next search for that text asks Spotify again and picks up anything the catalog has gained. When Spotify has nothing that fits, the search is still kept, with no results, so typing it again doesn't ask Spotify either. When a search fails once, for example because the network dropped, it has no results and the next search for the same text asks again. When Spotify says to slow down, CatalogSearching stops calling it until the time Spotify gives; every search until then has no results and doesn't ask Spotify, and the first search after that time asks again. Someone else pastes a YouTube link. Looking it up asks YouTube which song the video is, without bringing it into the app, and keeps its title, artist, and length if YouTube gave one. Looking the same video up again within a day answers from what was kept. A link that isn't to a song, or to a song the platform doesn't have, is refused.

## Types

```types
external Platform
  An application-supplied identifier for a streaming service whose links can be looked up.
```

## State

```state
a set of Searches with
  a text String
  a results seq of Results
  a searchedAt DateTime
a set of Unsettled Searches
a set of Results with
  a songId String
  a url String
  a title String
  an artist String
  an album String
  a duration Number
  an art String
a set of Pauses with
  an until DateTime
a set of Lookups with
  a platform Platform
  a songId String
  a title String
  an artist String
  an optional duration Number
  a lookedUpAt DateTime
Rule: text is what was typed with its ends trimmed, runs of spaces made single, and letters in lowercase, so searches that differ only in those ways are the same search.
Rule: results are the tracks Spotify's catalog search found for text, best first.
Rule: songId is the Spotify track id, and url is the original Spotify track URL for it.
Rule: duration is the track's length in seconds.
Rule: art is the link to an image of the track's album cover, or empty when Spotify has none.
Rule: a search is forgotten a day after its searchedAt.
Rule: there is at most one lookup for each platform and songId, and it is forgotten a day after its lookedUpAt.
Rule: a lookup's duration is the song's length in seconds, when the platform reported one.
Rule: a search is unsettled only when it failed, so the next search for the same text asks again.
Rule: there is at most one pause, and it is forgotten once its until has passed.
```

## Actions

```actions
search (text: String) : returns (search: Search)
  where text is blank
  then
    refuses BLANK_SEARCH "Type part of a song's title or artist to search for."
  where a search that is not in Unsettled Searches has this text
  then
    returns search
  where there is a pause whose until is later than now
  then
    add a new search with no results, searched now, to Unsettled Searches
    returns search
  where Spotify's catalog search finds tracks
  then
    add a new search whose results are those tracks, best first, searched now
    returns search
  where Spotify's catalog search finds nothing
  then
    add a new search with no results, searched now
    returns search
  where Spotify's catalog search reports it must slow down until a time
  then
    set the pause to that time
    add a new search with no results, searched now, to Unsettled Searches
    returns search
  where Spotify's catalog search fails for any other reason
  then
    add a new search with no results, searched now, to Unsettled Searches
    returns search

lookup (link: String) : returns (lookup: Lookup)
  where link isn't a link to a song on a platform, or the platform doesn't have the song it names
  then
    refuses BAD_LINK "That isn't a link to a song we can find."
  where a lookup has the platform and songId the link names
  then
    returns lookup
  where the platform has the song the link names
  then
    add a new lookup with that platform and songId and the title, artist, and duration the platform gives, looked up now
    returns lookup
```

## Queries

```queries
_results (search: Search) : many (songId: String, url: String, title: String, artist: String, album: String, duration: Number, art: String)
  The tracks the search found, best first; none when it found nothing, failed, or is unknown.

_lookup (lookup: Lookup) : optional (platform: Platform, songId: String, url: String, title: String, artist: String, duration: Number)
  The song the lookup found, with the original link for it; duration is 0 when the platform didn't report one. No row when the lookup is unknown.
```
