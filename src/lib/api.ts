export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://192.168.1.18:8765';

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

export type Job = {
  id: string;
  status: 'queued' | 'downloading' | 'completed' | 'failed';
  message: string;
  files: string[];
  created_at: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
  } catch {
    throw new Error(`Cannot reach downloader at ${API_URL}. Check the laptop IP and that the backend is running.`);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail || body.message || 'Request failed.');
  return body as T;
}

export const api = {
  health: () => request<{ ok: boolean }>('/api/health'),
  preview: (url: string) => request<Preview>('/api/preview', {
    method: 'POST', body: JSON.stringify({ url }),
  }),
  download: (data: { url: string; format: 'mp3' | 'mp4'; quality: string; lyrics: boolean }) =>
    request<Job>('/api/download', { method: 'POST', body: JSON.stringify(data) }),
  jobs: () => request<Job[]>('/api/jobs'),
  library: () => request<Array<{ name: string; title: string; size: number; modified: string; url: string }>>('/api/library'),
  fileUrl: (name: string) => `${API_URL}/api/files/${encodeURIComponent(name)}`,
};

export function formatDuration(seconds?: number | null) {
  if (!seconds || !Number.isFinite(seconds)) return '';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function formatSize(bytes: number) {
  if (!bytes) return '';
  return bytes < 1024 * 1024
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
