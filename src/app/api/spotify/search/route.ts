import { NextRequest, NextResponse } from 'next/server';
import {
  getTrackFromOEmbed,
  parseSpotifyTrackId,
  spotifyGet,
  spotifyBodySnippet,
} from '@/lib/spotify';

// Process-level cache: query string → { tracks, expiresAt }
// Identical searches within the same server process cost zero Spotify API calls.
const searchCache = new Map<string, { tracks: unknown[]; expiresAt: number }>();
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const MAX_CACHE_ENTRIES = 200;     // LRU-style cap

const SEARCH_UNAVAILABLE =
  'Song search is unavailable right now. You can still paste a Spotify song link, or clear the box to pick a featured song.';

function pruneSearchCache() {
  if (searchCache.size <= MAX_CACHE_ENTRIES) return;
  // Delete the oldest 20% when over capacity
  const deleteCount = Math.floor(MAX_CACHE_ENTRIES * 0.2);
  let i = 0;
  for (const key of searchCache.keys()) {
    if (i++ >= deleteCount) break;
    searchCache.delete(key);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query');

  if (!query) {
    return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
  }

  // A pasted song link names one exact track, so it needs no search, and the
  // public lookup works even while the Web API refuses us. Handled before the
  // cache because its key is lower-cased and track ids are case-sensitive.
  const linkedId = parseSpotifyTrackId(query);
  if (linkedId) {
    try {
      const track = await getTrackFromOEmbed(linkedId);
      const res = NextResponse.json({ tracks: track ? [track] : [] });
      res.headers.set('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=900');
      return res;
    } catch (error) {
      console.error('Spotify link lookup failed:', error);
      return NextResponse.json(
        { error: 'Could not open that Spotify link. Please try again shortly.' },
        { status: 502 }
      );
    }
  }

  const cacheKey = query.toLowerCase().trim();

  // Serve from process cache if fresh
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    const res = NextResponse.json({ tracks: cached.tracks });
    res.headers.set('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=900');
    res.headers.set('X-Cache', 'HIT');
    return res;
  }

  try {
    // The process cache above handles dedup; spotifyGet sends no-store so
    // Next.js never mixes one query's response into another's.
    const searchResponse = await spotifyGet(
      `search?q=${encodeURIComponent(query)}&type=track&limit=10`
    );

    if (!searchResponse.ok) {
      console.error('Spotify API Error on search:', {
        status: searchResponse.status,
        // Read as text first: an upstream block page is not JSON, and parsing
        // it used to replace the real status with a parse error.
        body: spotifyBodySnippet(searchResponse.text, 120),
      });
      // Serve stale cache on Spotify error if available
      if (cached) {
        const res = NextResponse.json({ tracks: cached.tracks });
        res.headers.set('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=900');
        res.headers.set('X-Cache', 'STALE');
        return res;
      }
      const response = NextResponse.json(
        {
          error: searchResponse.status === 403
            ? SEARCH_UNAVAILABLE
            : 'Failed to search tracks on Spotify.',
        },
        { status: searchResponse.status === 403 ? 503 : searchResponse.status }
      );
      if (searchResponse.status === 403) response.headers.set('Retry-After', '60');
      return response;
    }

    const items: any[] = searchResponse.json?.tracks?.items ?? [];
    const tracks = items
      .filter((track) => track?.id)
      .map((track: any) => ({
        id: track.id,
        name: track.name ?? 'Unknown track',
        artist: Array.isArray(track.artists)
          ? track.artists.map((a: any) => a?.name).filter(Boolean).join(', ')
          : '',
        albumArt: track.album?.images?.[0]?.url || '',
      }));

    // Update process cache
    searchCache.set(cacheKey, { tracks, expiresAt: Date.now() + CACHE_TTL });
    pruneSearchCache();

    const res = NextResponse.json({ tracks });
    res.headers.set('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=900');
    res.headers.set('X-Cache', 'MISS');
    return res;

  } catch (error) {
    console.error('Server-side error in /api/spotify/search:', error);
    if (cached) {
      const res = NextResponse.json({ tracks: cached.tracks });
      res.headers.set('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=900');
      res.headers.set('X-Cache', 'STALE-ERROR');
      return res;
    }
    // The cause is logged above; visitors get what they can do instead.
    return NextResponse.json({ error: SEARCH_UNAVAILABLE }, { status: 503 });
  }
}
