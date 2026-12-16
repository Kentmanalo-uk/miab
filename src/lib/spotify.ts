let accessToken = '';
let tokenExpiresAt = 0;

/**
 * Reads the response body once, as text, and only then tries to parse it.
 *
 * `response.json()` was what produced errors like
 *   Unexpected token 'A', "Active pre"... is not valid JSON
 * which says nothing about what actually went wrong. Spotify — and anything
 * sitting in front of it, such as an edge network blocking a datacentre IP —
 * can answer with plain text or HTML, and when it does, the parse error
 * replaces the real message and the real status code.
 *
 * Returns the parsed body when it is JSON, and the raw text when it is not, so
 * the caller can report either.
 */
async function readBody(
  response: Response
): Promise<{ json: any | null; text: string }> {
  const text = await response.text();
  try {
    return { json: JSON.parse(text), text };
  } catch {
    return { json: null, text };
  }
}

/** Enough of an unexpected body to identify it, without dumping a whole page. */
function snippet(text: string, max = 200): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length > max ? `${collapsed.slice(0, max)}…` : collapsed;
}

/**
 * Retrieves a Spotify access token, refreshing it if necessary.
 * This is the single source of truth for the Spotify token.
 */
const SPOTIFY_TIMEOUT_MS = 8000;

function timeoutSignal(ms: number): AbortSignal {
  return AbortSignal.timeout(ms);
}

export async function getAccessToken() {
  if (accessToken && Date.now() < tokenExpiresAt) {
    return accessToken;
  }

  // Trimmed. A credential pasted into a hosting dashboard very easily picks up
  // a trailing newline or space, which is invisible in the UI and produces a
  // failure that looks nothing like "your value has a space on the end".
  const client_id = process.env.SPOTIFY_CLIENT_ID?.trim();
  const client_secret = process.env.SPOTIFY_CLIENT_SECRET?.trim();

  if (!client_id || !client_secret) {
    throw new Error(
      'Spotify API credentials are not configured in environment variables.'
    );
  }

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization:
        'Basic ' + Buffer.from(client_id + ':' + client_secret).toString('base64'),
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
    signal: timeoutSignal(SPOTIFY_TIMEOUT_MS),
  });

  const { json, text } = await readBody(response);

  if (!response.ok || !json?.access_token) {
    // The client id is safe to log — it is public by design, and knowing which
    // credential was in play is most of what makes these reports actionable.
    // The secret is never included.
    console.error('Spotify token request failed', {
      status: response.status,
      contentType: response.headers.get('content-type'),
      clientIdPrefix: client_id.slice(0, 6),
      body: snippet(text),
    });
    throw new Error(
      json?.error_description ||
        json?.error ||
        `Spotify token request failed (HTTP ${response.status}): ${snippet(text, 120)}`
    );
  }

  accessToken = json.access_token;
  // Refresh token 5 minutes before it expires
  tokenExpiresAt = Date.now() + (json.expires_in - 300) * 1000;

  return accessToken;
}

/**
 * A GET against the Spotify Web API with the app token attached.
 *
 * Central so every caller gets the same defensive body handling, rather than
 * each route reimplementing it and each one losing the message differently.
 */
export async function spotifyGet(
  path: string
): Promise<{ ok: boolean; status: number; json: any | null; text: string }> {
  if (Date.now() < apiBlockedUntil) {
    return { ok: false, status: 403, json: null, text: PREMIUM_REQUIRED };
  }

  const token = await getAccessToken();
  const response = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: timeoutSignal(SPOTIFY_TIMEOUT_MS),
  });
  const { json, text } = await readBody(response);
  if (response.status === 403 && /premium subscription required/i.test(text)) {
    apiBlockedUntil = Date.now() + API_BLOCK_MS;
  }
  return { ok: response.ok, status: response.status, json, text };
}

/**
 * Spotify only serves the Web API while the account that owns the app has an
 * active Premium subscription. Without one, tokens are still issued but every
 * request answers 403. That is an account state, not a glitch, so stop asking
 * for a few minutes instead of repeating the refused call for every visitor.
 * The API is retried after that, so search returns by itself once fixed.
 */
const PREMIUM_REQUIRED = 'Active premium subscription required for the owner of the app.';
const API_BLOCK_MS = 10 * 60 * 1000;
let apiBlockedUntil = 0;

export interface SpotifyTrackSummary {
  id: string;
  name: string;
  artist: string;
  albumArt: string;
}

/** The track id in a pasted Spotify song link or URI, or null. */
export function parseSpotifyTrackId(input: string): string | null {
  const match = input
    .trim()
    .match(
      /^(?:spotify:track:|(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/)([A-Za-z0-9]{22})(?![A-Za-z0-9])/i
    );
  return match ? match[1] : null;
}

/**
 * Title and cover for one track from Spotify's public oEmbed endpoint, which
 * needs no token and so keeps working when the Web API is refused. It does not
 * report the artist. Returns null when the track does not exist.
 */
export async function getTrackFromOEmbed(
  id: string
): Promise<SpotifyTrackSummary | null> {
  const trackUrl = `https://open.spotify.com/track/${id}`;
  const response = await fetch(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`,
    { cache: 'no-store', signal: timeoutSignal(SPOTIFY_TIMEOUT_MS) }
  );
  const { json, text } = await readBody(response);
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok || !json?.title) {
    throw new Error(
      `Spotify oEmbed failed (HTTP ${response.status}): ${snippet(text, 120)}`
    );
  }
  return { id, name: json.title, artist: '', albumArt: json.thumbnail_url || '' };
}

export { snippet as spotifyBodySnippet };
