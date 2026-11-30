# Matching

## Purpose

Find a song's counterpart on another platform from its title and artist, remember the answer so the same search is never paid for twice, and let people correct an answer that's wrong.

## Principle

A caller supplies a target platform, title, and artist. The target platform's search returns ranked candidates, and the first candidate becomes the answer. Repeating a completed search for the same platform, title, and artist reuses the result, including when there were no candidates. Rejecting a candidate selects the next one without another search. A transient failure can be retried. A quota pause applies only to the platform that reported it and lasts until its reset time.

## Types

```types
external Platform
  An application-supplied identifier for a streaming service with a search adapter.
```

## State

```state
a set of Matches with
  a platform Platform
  a title String
  an artist String
  a candidates seq of String
  a rejected set of String
  an optional songId String
a set of Unsettled Matches
a set of Pauses with
  a unique platform Platform
  an until DateTime
Rule: candidates and rejected identifiers are scoped to the match platform. The platform adapter supplies candidates in ranked order and builds their canonical URLs.
Rule: songId is the first candidate that isn't rejected. A match has none when its search found nothing or failed, or when every candidate was rejected.
Rule: a match is unsettled only when its search failed, so the next find for the same platform, title, and artist searches again.
```

## Actions

```actions
find (platform: Platform, title: String, artist: String) : returns (match: Match)
  where a match that is not in Unsettled Matches has this platform, title, and artist
  then
    returns match
  where a pause for platform has an until that's later than now
  then
    add a new match with no candidates to Unsettled Matches
    returns match
  where the platform search finds songs
  then
    add a new match whose candidates are the songs' ids, best first, and whose songId is the first of them
    returns match
  where the platform search finds nothing
  then
    add a new match with no candidates
    returns match
  where the platform search reports its quota is used up until a time
  then
    set the pause for platform to that time
    add a new match with no candidates to Unsettled Matches
    returns match
  where the platform search fails for any other reason
  then
    add a new match with no candidates to Unsettled Matches
    returns match

reject (match: Match, songId: String) : returns (match: Match)
  where match is in Matches
  then
    add songId to the match's rejected
    set the match's songId to its first candidate that isn't rejected, or to none when every candidate is rejected
    returns match
  where match is not in Matches
  then
    returns match
```

## Queries

```queries
_url (match: Match) : optional (url: String)
  The song's link on the match's platform; no row when the match found nothing or is unknown.
```
