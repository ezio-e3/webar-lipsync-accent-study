// Bump whenever video file contents change without a filename change - a
// cache entry is matched by URL only, so the old bytes would otherwise be
// served forever. v3: real stimulus clips + neutral filenames (2026-10-08).
const VIDEO_CACHE_NAME = "webar-trial-videos-v3";

export interface PreloadProgress {
  url: string;
  loadedBytes: number;
  totalBytes: number;
  percent: number;
}

// Downloads a video fully into Cache Storage (disk), reporting progress.
// Deliberately does NOT keep the bytes in memory: the real stimuli are tens
// of MB each, and holding all of them as in-memory Blobs at once risked the
// browser killing the tab on phones. Playback later reads one video at a
// time back out of the cache (getCachedVideoUrl).
export async function preloadVideo(url: string, onProgress: (progress: PreloadProgress) => void): Promise<void> {
  const cache = await caches.open(VIDEO_CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) {
    const size = Number(cached.headers.get("content-length") ?? 0);
    onProgress({ url, loadedBytes: size, totalBytes: size, percent: 100 });
    return;
  }

  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }

  // One branch is written to the cache; the other is only counted for the
  // progress bar and discarded chunk by chunk.
  const cachePutPromise = cache.put(url, response.clone());

  const totalBytes = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body.getReader();
  let loadedBytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    loadedBytes += value.byteLength;
    onProgress({
      url,
      loadedBytes,
      totalBytes,
      percent: totalBytes > 0 ? Math.min(100, (loadedBytes / totalBytes) * 100) : 0,
    });
  }

  await cachePutPromise;
  onProgress({ url, loadedBytes, totalBytes: loadedBytes, percent: 100 });
}

// Reads one cached video into memory and returns a blob: URL for playback
// (no network). Caller must URL.revokeObjectURL it when done - see
// useCachedVideoUrl.
export async function getCachedVideoUrl(url: string): Promise<string> {
  const cache = await caches.open(VIDEO_CACHE_NAME);
  const cached = await cache.match(url);
  if (!cached) throw new Error(`Video not in cache: ${url}`);
  const raw = await cached.blob();
  // Explicit MIME type: iOS Safari can refuse to play an untyped blob: URL.
  const blob = raw.type ? raw : new Blob([raw], { type: "video/mp4" });
  return URL.createObjectURL(blob);
}
