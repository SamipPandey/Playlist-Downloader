export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "https://playlist-downloader-0up5.onrender.com";
export type Track = {
  id: string;
  title: string;
  artist: string;
  duration?: number | null;
  url: string;
  thumbnail?: string | null;
};

export type Preview = {
  title: string;
  count: number;
  tracks: Track[];
  truncated: boolean;
};

export type DownloadedFile = {
  name: string;
  title: string;
  size: number;
  url: string;
  lyrics: {
    type: 'synced' | 'plain';
    lines: { timeMs: number | null; text: string }[];
  } | null;
};

export type Job = {
  id: string;
  status: 'queued' | 'downloading' | 'completed' | 'failed';
  message: string;
  files: DownloadedFile[];
  created_at: string;
  completed_at?: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new Error(`Cannot reach the music server at ${API_URL}.`);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.detail || body.message || 'Request failed.');
  }
  return body as T;
}

export const api = {
  health: () => request<{ ok: boolean; service: string }>('/api/health'),
  preview: (url: string) =>
    request<Preview>('/api/preview', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  download: (data: {
    url: string;
    format: 'mp3' | 'mp4';
    quality: string;
    lyrics: boolean;
  }) =>
    request<Job>('/api/download', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  job: (id: string) => request<Job>(`/api/jobs/${encodeURIComponent(id)}`),
  jobs: () => request<Job[]>('/api/jobs'),
};

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDuration(seconds?: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
