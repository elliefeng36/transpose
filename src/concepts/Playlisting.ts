import type { Collection, Db } from "mongodb";
import type { Song } from "./SongRegistering.ts";

export class PlaylistExists extends Error {}
export class PlaylistNotFound extends Error {}
export class SongInPlaylist extends Error {}
export class SongNotInPlaylist extends Error {}
export class NotOwner extends Error {}

export interface Playlist {
  _id: string;
  title: string;
  owner: string;
  songs: Array<{
    song: Song;
    addedBy: string;
  }>;
}

export class PlaylistingConcept {
  private readonly playlists: Collection<Playlist>;

  constructor(
    db: Db,
    private readonly freshPlaylist: () => string = () => crypto.randomUUID(),
  ) {
    this.playlists = db.collection<Playlist>("playlisting.playlists");
  }

  async create({ title, owner }: { title: string; owner: string }) {
    const existing = await this.playlists.findOne({ title });
    if (existing !== null) {
      throw new PlaylistExists("Playlist already exists.");
    }

    const playlist = this.freshPlaylist();
    await this.playlists.insertOne({
      _id: playlist,
      title,
      owner,
      songs: [],
    });
    return { playlist };
  }

  async addSong({
    playlist,
    song,
    user,
  }: {
    playlist: string;
    song: Song;
    user: string;
  }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    if (doc === null) {
      throw new PlaylistNotFound("Playlist not found.");
    }
    if (doc.songs.some((s) => s.song._id === song._id)) {
      throw new SongInPlaylist("Song already exists in the playlist.");
    }

    await this.playlists.updateOne(
      { _id: playlist },
      { $push: { songs: { song, addedBy: user } } },
    );
    return { song };
  }

  async removeSong({
    playlist,
    song,
  }: {
    playlist: string;
    song: Song;
  }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    if (doc === null) {
      throw new PlaylistNotFound("Playlist not found.");
    }
    if (!doc.songs.some((s) => s.song._id === song._id)) {
      throw new SongNotInPlaylist("Song does not exist in the playlist.");
    }

    await this.playlists.updateOne(
      { _id: playlist },
      { $pull: { songs: { "song._id": song._id } as any } },
    );
    return { song };
  }

  // Deleting a playlist frees its title for a new one.
  async delete({ playlist, owner }: { playlist: string; owner: string }) {
    const result = await this.playlists.deleteOne({ _id: playlist, owner });
    if (result.deletedCount === 0) {
      throw new NotOwner("Only the playlist's owner can do that.");
    }
    return { playlist };
  }

  async transfer({ playlist, owner, newOwner }: { playlist: string; owner: string; newOwner: string }) {
    const result = await this.playlists.updateOne({ _id: playlist, owner }, { $set: { owner: newOwner } });
    if (result.matchedCount === 0) {
      throw new NotOwner("Only the playlist's owner can do that.");
    }
    return { playlist };
  }

  async _getPlaylist({ title }: { title: string }) {
    const doc = await this.playlists.findOne({ title });
    if (doc === null) return [];
    return [{ playlist: doc._id }];
  }

  async _details({ playlist }: { playlist: string }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    return doc === null ? [] : [{ title: doc.title, owner: doc.owner }];
  }

  async _getSongs({ playlist }: { playlist: string }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    if (doc === null) return [];
    return doc.songs.map((s) => ({ song: s.song }));
  }

  async _getStoredSong({ playlist, id }: { playlist: string; id: string }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    const entry = doc?.songs.find(({ song }) => song._id === id);
    return entry ? [{ song: entry.song }] : [];
  }

  async _isOwner({ playlist, user }: { playlist: string; user: string }) {
    const doc = await this.playlists.findOne({ _id: playlist, owner: user });
    return { allowed: doc !== null };
  }

  async _getSongsAddedByUser({
    user,
    playlist,
  }: {
    user: string;
    playlist: string;
  }) {
    const doc = await this.playlists.findOne({ _id: playlist });
    if (doc === null) return [];
    return doc.songs
      .filter((s) => s.addedBy === user)
      .map((s) => ({ song: s.song }));
  }
}
