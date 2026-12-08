import { Directory, File, Paths } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { API_URL, api, type DownloadedFile, type Job } from './api';

export type LocalTrack = {
  id: number;
  title: string;
  artist: string;
  fileUri: string;
  fileName: string;
  size: number;
  artworkUrl: string | null;
  lyrics: string | null;
  addedAt: string;
};

const MUSIC_DIR = new Directory(Paths.document, 'Music');
let database: Promise<SQLite.SQLiteDatabase> | null = null;

async function db() {
  if (!database) {
    database = SQLite.openDatabaseAsync('music-library.db');
  }
  const connection = await database;
  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT 'Unknown artist',
      fileUri TEXT NOT NULL UNIQUE,
      fileName TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      artworkUrl TEXT,
      lyrics TEXT,
      addedAt TEXT NOT NULL
    );
  `);
  return connection;
}

export async function getLocalLibrary(): Promise<LocalTrack[]> {
  const connection = await db();
  return connection.getAllAsync<LocalTrack>(
    'SELECT * FROM tracks ORDER BY addedAt DESC'
  );
}

export async function saveCompletedJobToPhone(job: Job): Promise<number> {
  if (job.status !== 'completed' || !job.files?.length) {
    throw new Error(job.message || 'There are no completed files to save.');
  }

  MUSIC_DIR.create({ idempotent: true, intermediates: true });
  const connection = await db();
  let saved = 0;

  for (const item of job.files as DownloadedFile[]) {
    const destination = new File(MUSIC_DIR, item.name);
    if (!destination.exists) {
      const remoteUrl = `${API_URL}${item.url}`;
      await File.downloadFileAsync(remoteUrl, destination);
    }

    await connection.runAsync(
      `INSERT OR REPLACE INTO tracks
       (title, artist, fileUri, fileName, size, artworkUrl, lyrics, addedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      item.title,
      'Unknown artist',
      destination.uri,
      item.name,
      item.size,
      null,
      item.lyrics ? JSON.stringify(item.lyrics) : null,
      new Date().toISOString()
    );
    saved += 1;
  }

  return saved;
}

export async function downloadJobToPhone(jobId: string): Promise<number> {
  const job = await api.job(jobId);
  return saveCompletedJobToPhone(job);
}

export async function deleteLocalTrack(track: LocalTrack): Promise<void> {
  const connection = await db();
  const file = new File(track.fileUri);
  if (file.exists) file.delete();
  await connection.runAsync('DELETE FROM tracks WHERE id = ?', track.id);
}
