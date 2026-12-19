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

// 検索に使うローマ字表記の候補を、見つかりやすい順に返す。
// 語ごとに空白で区切る書き方と詰める書き方、長音をそのまま書く書き方と短く書く書き方を組み合わせる。
export function romajiCandidates(tokens: ReadToken[]): string[] {
  const words = tokens.map(tokenRomaji).map((w) => w.trim()).filter((w) => w);
  if (words.length === 0) return [];
  const spaced = words.join(' ').replace(/\s+/g, ' ');
  const joined = words.join('').replace(/\s+/g, ' ');
  const list = [spaced, joined, shortenLongVowels(spaced), shortenLongVowels(joined)];
  return [...new Set(list)].filter((s) => isAlphabetOnly(s));
}

// 英字と数字と記号だけでできているか。日本語が残っているものはローマ字検索に使わない
export function isAlphabetOnly(s: string): boolean {
  return /^[\x20-\x7e]+$/.test(s.normalize('NFKC'));
}
