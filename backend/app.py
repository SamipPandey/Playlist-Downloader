from __future__ import annotations

import json
import re
import threading
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException, Request as FastAPIRequest
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
import yt_dlp

DOWNLOAD_DIR = Path.home() / "Downloads" / "Song"
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Conservative limits for Render's small free instance.
MAX_PLAYLIST_ITEMS = 25
MAX_FILE_BYTES = 150 * 1024 * 1024
MAX_JOB_STORAGE_BYTES = 300 * 1024 * 1024
MAX_TOTAL_STORAGE_BYTES = 400 * 1024 * 1024
MAX_FILE_AGE_SECONDS = 6 * 60 * 60
MAX_JOB_AGE_SECONDS = 6 * 60 * 60
MAX_ACTIVE_JOBS = 1

app = FastAPI(title="Music Downloader API", version="1.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=False,
                   allow_methods=["GET", "POST"], allow_headers=["*"])
JOBS: dict[str, dict[str, Any]] = {}
LOCK = threading.Lock()
RATE_LOCK = threading.Lock()
RATE_BUCKETS: dict[tuple[str, str], deque[float]] = defaultdict(deque)
ALLOWED_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com",
                 "youtu.be", "music.youtube.com"}
MEDIA_EXTENSIONS = {".mp3", ".mp4", ".m4a", ".webm"}


def enforce_rate_limit(
    request: FastAPIRequest, action: str, limit: int, window_seconds: int
) -> None:
    now = time.monotonic()
    client = request.client.host if request.client else "unknown"
    key = (client, action)
    with RATE_LOCK:
        bucket = RATE_BUCKETS[key]
        while bucket and now - bucket[0] >= window_seconds:
            bucket.popleft()
        if len(bucket) >= limit:
            retry = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                429,
                "Too many requests. Please wait before trying again.",
                headers={"Retry-After": str(retry)},
            )
        bucket.append(now)


def cleanup_old_data() -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=MAX_JOB_AGE_SECONDS)
    with LOCK:
        expired = [
            job_id for job_id, item in JOBS.items()
            if item.get("status") not in {"queued", "downloading"}
            and item.get("created_at")
            and datetime.fromisoformat(item["created_at"]) < cutoff
        ]
        for job_id in expired:
            JOBS.pop(job_id, None)

    for path in DOWNLOAD_DIR.iterdir():
        try:
            if path.is_file() and time.time() - path.stat().st_mtime > MAX_FILE_AGE_SECONDS:
                path.unlink(missing_ok=True)
        except OSError:
            pass

    media = []
    total = 0
    for path in DOWNLOAD_DIR.iterdir():
        try:
            if path.is_file() and path.suffix.lower() in MEDIA_EXTENSIONS:
                size = path.stat().st_size
                total += size
                media.append((path.stat().st_mtime, path, size))
        except OSError:
            pass
    for _, path, size in sorted(media):
        if total <= MAX_TOTAL_STORAGE_BYTES:
            break
        try:
            path.unlink(missing_ok=True)
            total -= size
        except OSError:
            pass


def validate_url(raw: str) -> str:
    value = raw.strip()
    parsed = urlparse(value)
    host = (parsed.hostname or "").lower()
    if (
        parsed.scheme != "https"
        or host not in ALLOWED_HOSTS
        or parsed.username
        or parsed.password
        or parsed.port not in (None, 443)
    ):
        raise HTTPException(400, "Paste a valid HTTPS YouTube video or playlist link.")
    return value


def fetch_lyrics(title: str, artist: str = "") -> dict[str, Any] | None:
    """Return timestamped lyrics as JSON metadata; never write .lrc files."""
    try:
        query = urlencode({"track_name": title, "artist_name": artist})
        req = Request(f"https://lrclib.net/api/search?{query}",
                      headers={"User-Agent": "MusicPlayer/1.0"})
        with urlopen(req, timeout=8) as response:
            results = json.loads(response.read().decode("utf-8"))
        if not isinstance(results, list) or not results:
            return None
        results.sort(key=lambda row: bool(row.get("syncedLyrics")), reverse=True)
        best = results[0]
        synced = best.get("syncedLyrics")
        plain = best.get("plainLyrics")
        if synced:
            lines = []
            for line in synced.splitlines():
                match = re.match(r"\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\](.*)", line)
                if match:
                    mm, ss, fraction, text = match.groups()
                    ms = int((fraction or "0").ljust(3, "0")[:3])
                    lines.append({"timeMs": (int(mm) * 60 + int(ss)) * 1000 + ms,
                                  "text": text.strip()})
            if lines:
                return {"type": "synced", "lines": lines}
        if plain:
            return {"type": "plain",
                    "lines": [{"timeMs": None, "text": line}
                              for line in plain.splitlines()]}
    except Exception:
        pass
    return None


class PreviewRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)


class DownloadRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)
    format: str = Field(default="mp3", pattern="^(mp3|mp4)$")
    quality: str = Field(default="192", pattern="^(128|192|256|320)$")
    lyrics: bool = True


@app.get("/api/health")
def health():
    return {"ok": True, "service": "Music Downloader API", "version": "1.2.0"}


@app.post("/api/preview")
def preview(payload: PreviewRequest, request: FastAPIRequest):
    enforce_rate_limit(request, "preview", limit=10, window_seconds=60)
    cleanup_old_data()
    url = validate_url(payload.url)
    opts = {"extract_flat": "in_playlist", "playlistend": MAX_PLAYLIST_ITEMS,
            "quiet": True, "no_warnings": True, "ignoreerrors": True,
            "skip_download": True, "socket_timeout": 15}
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
    except Exception as exc:
        raise HTTPException(422, f"Could not read this link: {exc}") from exc
    if not info:
        raise HTTPException(422, "No video or playlist information was found.")
    entries = [row for row in (info.get("entries") or []) if row] or [info]
    tracks = []
    for row in entries[:MAX_PLAYLIST_ITEMS]:
        video_id = row.get("id")
        item_url = row.get("webpage_url") or row.get("url")
        if (not item_url or not str(item_url).startswith("http")) and video_id:
            item_url = f"https://www.youtube.com/watch?v={video_id}"
        thumbnails = row.get("thumbnails") or []
        tracks.append({"id": str(video_id or uuid.uuid4()),
                       "title": row.get("title") or "Untitled",
                       "artist": row.get("uploader") or row.get("channel") or "YouTube",
                       "duration": row.get("duration"), "url": item_url,
                       "thumbnail": thumbnails[-1].get("url") if thumbnails else None})
    return {"title": info.get("title") or "YouTube", "count": len(tracks),
            "tracks": tracks,
            "truncated": bool(info.get("entries")) and len(tracks) >= MAX_PLAYLIST_ITEMS}


def run_download(job_id: str, request: DownloadRequest) -> None:
    with LOCK:
        JOBS[job_id]["status"] = "downloading"
        JOBS[job_id]["message"] = "Preparing download…"
    try:
        validate_url(request.url)
        output = str(DOWNLOAD_DIR / "%(title).140B [%(id)s].%(ext)s")
        opts: dict[str, Any] = {
            "outtmpl": output,
            "noplaylist": False,
            "playlistend": MAX_PLAYLIST_ITEMS,
            "max_filesize": MAX_FILE_BYTES,
            "match_filter": yt_dlp.utils.match_filter_func("duration <= 7200"),
            "ignoreerrors": True,
            "quiet": True,
            "no_warnings": True,
            "socket_timeout": 20,
            "retries": 1,
            "fragment_retries": 1,
            "concurrent_fragment_downloads": 1,
        }
        if request.format == "mp3":
            opts.update({"format": "bestaudio/best",
                         "postprocessors": [
                             {"key": "FFmpegExtractAudio", "preferredcodec": "mp3",
                              "preferredquality": request.quality},
                             {"key": "FFmpegMetadata"},
                             {"key": "EmbedThumbnail"}],
                         "writethumbnail": True})
        else:
            opts.update({"format": "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/best",
                         "merge_output_format": "mp4"})
        before = {p.name for p in DOWNLOAD_DIR.iterdir() if p.is_file()}
        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.download([request.url])
        created = [
            p for p in DOWNLOAD_DIR.iterdir()
            if p.is_file() and p.name not in before
            and p.suffix.lower() in MEDIA_EXTENSIONS
            and p.stat().st_size <= MAX_FILE_BYTES
        ][:MAX_PLAYLIST_ITEMS]
        kept = []
        job_bytes = 0
        for path in created:
            size = path.stat().st_size
            if job_bytes + size <= MAX_JOB_STORAGE_BYTES:
                kept.append(path)
                job_bytes += size
            else:
                path.unlink(missing_ok=True)
        files = []
        for path in kept:
            title = path.stem.split(" [")[0]
            files.append({"name": path.name, "title": title,
                          "size": path.stat().st_size,
                          "url": f"/api/files/{path.name}",
                          "lyrics": fetch_lyrics(title) if request.lyrics and
                          path.suffix.lower() == ".mp3" else None})
        with LOCK:
            if job_id not in JOBS:
                return
            JOBS[job_id].update({
                "status": "completed" if files else "failed",
                "message": f"{len(files)} file(s) ready to transfer." if files
                           else "No media files were downloaded.",
                "files": files,
                "completed_at": datetime.now(timezone.utc).isoformat()})
        cleanup_old_data()
    except Exception:
        with LOCK:
            if job_id in JOBS:
                JOBS[job_id].update({
                    "status": "failed",
                    "message": "Download failed. Check the link and try again.",
                    "completed_at": datetime.now(timezone.utc).isoformat(),
                })


@app.post("/api/download")
def start_download(payload: DownloadRequest, request: FastAPIRequest):
    enforce_rate_limit(request, "download", limit=3, window_seconds=3600)
    cleanup_old_data()
    validate_url(payload.url)
    job_id = str(uuid.uuid4())
    item = {"id": job_id, "status": "queued", "message": "Added to queue.",
            "files": [], "created_at": datetime.now(timezone.utc).isoformat()}
    with LOCK:
        active = sum(
            1 for job in JOBS.values()
            if job.get("status") in {"queued", "downloading"}
        )
        if active >= MAX_ACTIVE_JOBS:
            raise HTTPException(429, "The downloader is busy. Try again shortly.")
        JOBS[job_id] = item
    threading.Thread(target=run_download, args=(job_id, payload), daemon=True).start()
    return item


@app.get("/api/jobs")
def jobs():
    cleanup_old_data()
    with LOCK:
        return sorted(JOBS.values(), key=lambda row: row["created_at"], reverse=True)


@app.get("/api/jobs/{job_id}")
def job(job_id: str):
    cleanup_old_data()
    with LOCK:
        item = JOBS.get(job_id)
        if not item:
            raise HTTPException(404, "Job not found.")
        return item


@app.get("/api/library")
def library():
    cleanup_old_data()
    result = []
    for path in sorted(DOWNLOAD_DIR.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        if path.is_file() and path.suffix.lower() in MEDIA_EXTENSIONS:
            stat = path.stat()
            result.append({"name": path.name, "title": path.stem.split(" [")[0],
                           "size": stat.st_size,
                           "modified": datetime.fromtimestamp(
                               stat.st_mtime, timezone.utc).isoformat(),
                           "url": f"/api/files/{path.name}"})
    return result


@app.get("/api/files/{filename}")
def get_file(filename: str):
    if Path(filename).name != filename:
        raise HTTPException(400, "Invalid filename.")
    path = DOWNLOAD_DIR / filename
    if (not path.is_file() or path.suffix.lower() not in MEDIA_EXTENSIONS
            or path.stat().st_size > MAX_FILE_BYTES):
        raise HTTPException(404, "File not found.")
    return FileResponse(path, filename=path.name)
