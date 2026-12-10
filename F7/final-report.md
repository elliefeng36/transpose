# Transpose Final Report

## Domain

Friends frequently use music to spend time and connect together. For instance, they might build a playlist for a road trip or a party, or trade songs to communicate thoughts and feelings. Most of this—searching for songs, saving them to playlists, and sharing songs with friends—happens inside a streaming service, like Spotify, YouTube Music, or Apple Music.

As of 2025, Spotify consisted of 31.4% of global music subscriptions, Apple Music of 12.6%, and YouTube Music of 12.4% ([Source](https://www.chartlex.com/blog/business/music-streaming-market-share-2026)). Meanwhile, for the US population, in 2026, 32% of the US population listened to Spotify, 23% to YouTube Music, 12% to Apple Music, and 12% to Pandora ([Source](https://www.edisonresearch.com/wp-content/uploads/2026/03/The-Infinite-Dial-2026-Presentation.pdf)). While the proportion of music streamers differs between different populations, overall, the music streaming market is clearly quite fractured between the main music providers.

![alt text](image-1.png)

[Source](https://www.edisonresearch.com/wp-content/uploads/2026/03/The-Infinite-Dial-2026-Presentation.pdf)

But sharing music across platforms is highly inconvenient: most users listen to music through playlists, and it is highly difficult to share a Spotify playlist, for instance, with someone who does not use Spotify. In fact, someone is unable to listen to a Spotify playlist at all unless they get a Spotify account, and even if they do make an account, they're unable to even choose the order in which to play the music in a playlist ([Source](https://community.spotify.com/forum/en/discussion/5268490/share-spotify-playlist-to-non-spotify-user)).

Since no music platform fully dominates the whole population, friends often end up using different music platforms, so it's difficult to share music or make playlists with friends. Notably, there’s also a lot of friction to switching platforms, since a streaming service contains all your playlists and listening history.

Music is a powerful tool for connection, and being unable to share and, more importantly, collaborate through music effectively removes that tool from us.

## **Bad situations**

My family has YouTube Premium, while many of my friends have Spotify Premium. None of us are willing to switch platforms because it’s cheaper and more convenient to stick with what we currently have. After all, family plans are far cheaper than individual plans, and if I were to switch platforms, I'd also want to convince my entire family to switch platforms, too--a task that's far easier said than done. So, it becomes a hassle to share music, as my friends and I cannot simply add each other to playlists, and instead, every individual song has to be translated between platforms.

If a group of friends who use different music streaming platforms wants to go on a road trip and collaborate on a group playlist for it, then they would have to pick one platform to host the playlist, and anyone who used a different platform wouldn’t be able to directly contribute. This is unfair and may feel exclusionary. The workaround, which is telling someone with the right platform what songs to add, is unwieldy and annoying, especially if the playlist is meant to be very long.

## Design choices

Internal representation of songs
Originally wanted to handle remixes and let people add remixes as an option, so each ISRC linked to a set of songs due to concerns about API limits
When we realized APIs were fast and limits were no longer a worry, no longer stored a universal set of transpositions

We had many discussions on various design choices. Firstly, we had to choose an internal representation of the songs in our concept design. We originally wanted to handle remixes and let people add different versions of songs, such that each ISRC linked to a set of songs in the internal representation. We also wanted to store these “transpositions” locally due to API limit concerns, but we realized our APIs were fast and unlimited, so we heavily simplified our representations. This made the implementation much simpler.

We also had to decide how to handle exporting playlists. We wanted to make something as fast and ergonomic as possible, which we first wanted to do through Spotify API. However, we ran into API limits with this path. We then pivoted to Soundiiz after only seeing unsatisfactory solutions with the Spotify API. Though this offloads some of the exporting to a third party, this was a much more feasible path overall.

One last major design choice was how to handle importing playlists. At first, we didn’t believe that importing playlists into Transpose was a very important feature, but manually adding songs to make a sizable playlist turned out to be not very ergonomic. So, we experimented to find a way to work around API limits to allow a fairly smooth importing process.

## Final Implementation

In Transpose, users can collaborate on cross-platform playlists. Users can either make a playlist from scratch or import a playlist from Spotify or Youtube. Importing uses a fast third-party site that turns playlists into CSVs. Users can add songs to playlists by searching by the song’s name.

Users who wish to collaborate must both make accounts on Transpose. Any user can create a playlist and send an invitation to others to collaborate on it, which they must accept in order to start collaborating. Any new songs added to the playlist by any collaborator appear automatically.

Playlists can be exported from Transpose to another platform (i.e. Youtube Music or Spotify); however, updating an exported playlist in one of those platforms does not automatically reflect on Transpose. Users must export the playlist to their preferred platform each time.

## User Studies

Overall, our user studies went well, with both participants finishing all the tasks we set with minimal or no help at all. Both users showed interest in using the app more and expressed that the app was responsive and intuitive. However, we did note a few issues from user studies.

First, there were a couple bugs. A browser sometimes couldn’t tell if Spotify had been logged into within the browser. There was also an instance of a popular song not being found. If we had more time with this project, we would spend more time trying to recreate this bug and console logging the issues to see where the problems originated from.

There were also a few user experience issues we saw. The biggest task User 1 struggled with was changing the default platform in user settings. We decided to fix this issue by allowing users to choose their preferred platform when signing up for an account, which greatly reduces the need for the user to change platforms at all. Additionally, when initially choosing their preferred platform, we added the text “You can change this later in Settings” to indicate to the user where this option is found.

We also found some issues with communicating what different icons and actions actually did. Specifically, tooltips faded in, which made it more difficult to figure out what each icon meant, and leaving a playlist (but not deleting its existence) was an action labeled “Delete Playlist”, which conveys the wrong idea. We made tooltips instant and renamed “Delete Playlist” to “Leave Playlist” to fix these issues.

Lastly, we made some aesthetic changes. The dark mode we implemented was a bit straining on the eyes because it was too bright and saturated, which one user complained about, so we darkened and desaturated it. We also added album covers to song playlists, as one user mentioned that it was hard to differentiate songs, and they were used to associating songs with album cover pictures.
