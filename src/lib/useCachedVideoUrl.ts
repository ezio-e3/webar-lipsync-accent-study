"use client";

import { useEffect, useState } from "react";
import { getCachedVideoUrl } from "@/lib/videoPreload";

// blob: URL for one already-preloaded video, read from Cache Storage only
// while it's needed and revoked as soon as `file` changes or the caller
// unmounts - so at most one stimulus is held in memory at a time.
// retryKey: bump it to re-attempt a failed read.
export function useCachedVideoUrl(
  file: string | null,
  retryKey = 0
): { url: string | null; error: string | null } {
  const [state, setState] = useState<{ file: string | null; url: string | null; error: string | null }>({
    file: null,
    url: null,
    error: null,
  });

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let created: string | null = null;
    getCachedVideoUrl(file)
      .then((url) => {
        created = url;
        if (cancelled) URL.revokeObjectURL(url);
        else setState({ file, url, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ file, url: null, error: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [file, retryKey]);

  // Never hand back a URL belonging to a previous file.
  return state.file === file ? { url: state.url, error: state.error } : { url: null, error: null };
}
