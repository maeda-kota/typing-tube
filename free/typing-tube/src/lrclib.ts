// LRCLIB (https://lrclib.net) から同期歌詞を検索する。
import { readTokens } from './kana';
import { isAlphabetOnly, romajiSearchWords, romajiSimilarity, romajiTitle } from './romanize';

export interface LrclibTrack {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  syncedLyrics: string | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchSearch(params: URLSearchParams): Promise<LrclibTrack[]> {
  let res = await fetch(`https://lrclib.net/api/search?${params}`);
  // 短い間に検索しすぎると 429 が返るので、指定された秒数 (なければ 2 秒) 待って1回だけやり直す
  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after'));
    await sleep((Number.isFinite(wait) && wait > 0 ? Math.min(wait, 10) : 2) * 1000);
    res = await fetch(`https://lrclib.net/api/search?${params}`);
  }
  if (!res.ok) throw new Error(`LRCLIB の検索に失敗しました (${res.status})`);
  const list = (await res.json()) as LrclibTrack[];
  return list.filter((t) => t.syncedLyrics);
}

export async function searchLrclib(track: string, artist: string): Promise<LrclibTrack[]> {
  const params = new URLSearchParams();
  if (track) params.set('track_name', track);
  if (artist) params.set('artist_name', artist);
  return fetchSearch(params);
}

// 曲名・アーティスト名・アルバム名のどれかに含まれる語で検索する
function searchLrclibFree(q: string): Promise<LrclibTrack[]> {
  return fetchSearch(new URLSearchParams({ q }));
}

// 一度に送る検索を limit 件までに抑えて順に実行する。LRCLIB に負担をかけず、429 も避けるため
async function runLimited<T>(jobs: (() => Promise<T>)[], limit: number): Promise<PromiseSettledResult<T>[]> {
  const out: PromiseSettledResult<T>[] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      try {
        out[i] = { status: 'fulfilled', value: await jobs[i]() };
      } catch (reason) {
        out[i] = { status: 'rejected', reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
  return out;
}

// 似ているとみなす近さの下限。曲リストの曲で試すと、同じ曲 (アレンジ違いを含む) は 0.69 以上、別の曲は 0.53 以下だった
const MIN_SIMILARITY = 0.65;

export interface RomajiSearchResult {
  romaji: string; // 探したローマ字表記
  tracks: LrclibTrack[]; // 近い順
}

// 日本語の曲名で見つからなかったときに、ローマ字の表記で探す。
// LRCLIB は単語単位でしか一致を見ないので、曲名をローマ字の単語に分けて1語ずつ検索し、
// まとめた結果を元の曲名との近さで並べる。こうすると空白の位置や長音の書き方が違う登録も拾える。
// アーティスト名は英字のものから使い、見つからなければ日本語のものでも探す
// (曲名だけローマ字で、アーティスト名は日本語のまま登録されている曲がある)。
// アーティスト名がなければ曲名の語だけで探す。
export async function searchLrclibByRomaji(track: string, artists: string[]): Promise<RomajiSearchResult | null> {
  if (!track || isAlphabetOnly(track)) return null;
  const tokens = await readTokens(track);
  const romaji = romajiTitle(tokens);
  const words = romajiSearchWords(tokens);
  if (words.length === 0) return null;
  const named = [...new Set(artists.filter((a) => a))];
  const alpha = named.filter(isAlphabetOnly).slice(0, 2);
  const other = named.filter((a) => !isAlphabetOnly(a)).slice(0, 1);
  const rounds = named.length === 0 ? [['']] : [alpha, other].filter((r) => r.length > 0);

  for (const round of rounds) {
    const queries: [string, string][] = [];
    for (const artist of round) {
      if (isAlphabetOnly(romaji)) queries.push([romaji, artist]);
      for (const w of words) queries.push([w, artist]);
    }
    const settled = await runLimited(queries.map(([t, a]) => () => searchLrclib(t, a)), 3);
    if (settled.every((r) => r.status === 'rejected')) throw (settled[0] as PromiseRejectedResult).reason;

    const byId = new Map<number, LrclibTrack>();
    for (const r of settled) if (r.status === 'fulfilled') for (const t of r.value) byId.set(t.id, t);
    const scored = [...byId.values()]
      .map((t) => ({ t, score: romajiSimilarity(romaji, t.trackName) }))
      .filter((x) => x.score >= MIN_SIMILARITY)
      .sort((a, b) => b.score - a.score);
    if (scored.length > 0) return { romaji, tracks: scored.map((x) => x.t) };
  }
  return { romaji, tracks: [] };
}

// 英字のアーティスト名だけで探す。曲名が英語で登録されているときの最後の手段
export async function searchLrclibByArtist(artists: string[]): Promise<LrclibTrack[]> {
  const alphaArtists = [...new Set(artists.filter((a) => a && isAlphabetOnly(a)))];
  for (const a of alphaArtists) {
    const list = await searchLrclibFree(a);
    if (list.length > 0) return list;
  }
  return [];
}

// ID を指定して1曲取得する。共有された譜面を組み立てるときに使う。
export async function getLrclib(id: number): Promise<LrclibTrack> {
  const res = await fetch(`https://lrclib.net/api/get/${id}`);
  if (!res.ok) throw new Error(`LRCLIB から歌詞を取得できませんでした (${res.status})`);
  return (await res.json()) as LrclibTrack;
}
