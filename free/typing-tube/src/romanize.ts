// 曲名やアーティスト名をヘボン式のローマ字にする。LRCLIB でローマ字表記の曲を探すときに使う。
// 漢字の読みは kana.ts の readTokens で取ってから渡す。ここは仮名からローマ字への変換だけを行う。

export interface ReadToken {
  surface: string; // 元の表記
  kana: string; // ひらがなの読み。読みがない語は表記をひらがなにしたもの
  pos?: string; // 品詞。助詞の は・へ・を を wa・e・o にするのに使う
}

const SINGLE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa',
};

// 2文字で1音になる仮名
const DOUBLE: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しぇ: 'she', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちぇ: 'che', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じぇ: 'je', じょ: 'jo', ぢゃ: 'ja', ぢゅ: 'ju', ぢょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo', ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
  つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso', いぇ: 'ye',
};

// ひらがなをローマ字にする。仮名以外の文字はそのまま残す。長音記号は直前の母音を繰り返す。
export function kanaToRomaji(kana: string): string {
  let out = '';
  let sokuon = false;
  for (let i = 0; i < kana.length; ) {
    const pair = kana.slice(i, i + 2);
    let r: string;
    if (DOUBLE[pair]) {
      r = DOUBLE[pair];
      i += 2;
    } else {
      const c = kana[i];
      i++;
      if (c === 'っ') {
        sokuon = true;
        continue;
      }
      if (c === 'ー') {
        const v = out.match(/[aiueo]$/);
        out += v ? v[0] : '';
        continue;
      }
      r = SINGLE[c] ?? c;
    }
    if (sokuon) {
      // っ は次の子音を重ねる。ch の前だけは t を付ける (まっちゃ → maccha ではなく matcha)
      if (r.startsWith('ch')) out += 't';
      else if (/^[bcdfghjkmpqrstvwxyz]/.test(r)) out += r[0];
      sokuon = false;
    }
    out += r;
  }
  return out;
}

function tokenRomaji(t: ReadToken): string {
  if (t.pos === '助詞') {
    if (t.surface === 'は') return 'wa';
    if (t.surface === 'へ') return 'e';
  }
  return kanaToRomaji(t.kana);
}

// 長音を短く書く表記 (saishuu → saishu、toukyou → tokyo)。LRCLIB には両方の書き方がある。
function shortenLongVowels(s: string): string {
  return s.replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o').replace(/ii/g, 'i').replace(/aa/g, 'a').replace(/ee/g, 'e');
}

// 曲名全体のローマ字表記。語ごとに空白で区切る (夜に駆ける → yoru ni kakeru)
export function romajiTitle(tokens: ReadToken[]): string {
  return tokens.map(tokenRomaji).join(' ').replace(/\s+/g, ' ').trim();
}

// LRCLIB は単語単位でしか一致を見ないので、曲名を単語に分けて1語ずつ検索に使う。
// 助詞と1文字の語は、ほかの曲にも多く出てくるので除く。長音を短く書いた形も加える。
export function romajiSearchWords(tokens: ReadToken[]): string[] {
  const words = tokens
    .filter((t) => t.pos !== '助詞')
    .flatMap((t) => tokenRomaji(t).split(/\s+/))
    .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter((w) => w.length >= 2);
  return [...new Set(words.flatMap((w) => [w, shortenLongVowels(w)]))];
}

// 英字と数字と記号だけでできているか。日本語が残っているものはローマ字検索に使わない
export function isAlphabetOnly(s: string): boolean {
  return /^[\x20-\x7e]+$/.test(s.normalize('NFKC'));
}

// 表記の揺れをそろえて比べられる形にする。大文字小文字・空白・記号・日本語を除き、
// 訓令式とヘボン式 (syu と shu など) と長音の書き方 (saishuu、saishu、saishū) をそろえる。
export function normalizeRomaji(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // ō などの長音符を外す
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/shi/g, 'si').replace(/chi/g, 'ti').replace(/tsu/g, 'tu').replace(/fu/g, 'hu').replace(/ji/g, 'zi')
    .replace(/sh/g, 'sy').replace(/ch/g, 'ty').replace(/j/g, 'zy').replace(/wo/g, 'o')
    .replace(/ou/g, 'o').replace(/oh/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o')
    .replace(/ii/g, 'i').replace(/aa/g, 'a').replace(/ee/g, 'e');
}

function bigrams(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

// 2文字ずつの並びがどれだけ共通するか (Dice 係数)
function dice(x: string, y: string): number {
  const bx = bigrams(x);
  const by = bigrams(y);
  if (bx.length === 0 || by.length === 0) return 0;
  const rest = [...by];
  let common = 0;
  for (const g of bx) {
    const i = rest.indexOf(g);
    if (i >= 0) {
      common++;
      rest.splice(i, 1);
    }
  }
  return (2 * common) / (bx.length + by.length);
}

// 母音を除き、続く同じ子音を1つにした形。カタカナ語のローマ字と英語のつづりは
// 母音で大きく違う (sutorippaa と stripper) ので、子音の並びでも比べる
function consonants(normalized: string): string {
  return normalized.replace(/[aiueo]/g, '').replace(/(.)\1+/g, '$1');
}

// 探している曲名 target と、LRCLIB の曲名 candidate がどれだけ近いかを 0〜1 で返す。
// candidate が target を含むときは 1 にする
// (YOASOBI - Yoru ni Kakeru のように、曲名の前後に別の文字が付いた登録があるため)。
export function romajiSimilarity(target: string, candidate: string): number {
  const x = normalizeRomaji(target);
  const y = normalizeRomaji(candidate);
  if (!x || !y) return 0;
  if (y.includes(x)) return 1;
  const cx = consonants(x);
  const cy = consonants(y);
  // 子音が少ないと別の曲とも並びが重なりやすいので、4文字以上のときだけ使い、少し低めに数える
  const byConsonants = cx.length >= 4 && cy.length >= 4 ? 0.95 * dice(cx, cy) : 0;
  return Math.max(dice(x, y), byConsonants);
}
