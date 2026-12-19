import { describe, expect, it } from 'vitest';
import { isAlphabetOnly, kanaToRomaji, normalizeRomaji, romajiSearchWords, romajiSimilarity, romajiTitle, type ReadToken } from '../src/romanize';

const tok = (surface: string, kana: string, pos = '名詞'): ReadToken => ({ surface, kana, pos });

describe('kanaToRomaji', () => {
  it.each([
    ['よる', 'yoru'], ['かける', 'kakeru'], ['しゃだん', 'shadan'], ['まっちゃ', 'matcha'],
    ['がっこう', 'gakkou'], ['ふらっしゅ', 'furasshu'], ['じんるい', 'jinrui'], ['りーだーず', 'riidaazu'],
  ])('%s を %s にする', (kana, romaji) => expect(kanaToRomaji(kana)).toBe(romaji));
});

describe('romajiTitle と romajiSearchWords', () => {
  const title = [tok('君', 'きみ'), tok('は', 'は', '助詞'), tok('誰', 'だれ'), tok('を', 'を', '助詞'), tok('愛す', 'あいす', '動詞')];
  it('助詞の は と を を wa と o にし、語ごとに区切る', () => {
    expect(romajiTitle(title)).toBe('kimi wa dare o aisu');
  });
  it('検索に使う語から助詞を除く', () => {
    expect(romajiSearchWords(title)).toEqual(['kimi', 'dare', 'aisu']);
  });
  it('長音を短く書いた語も加える', () => {
    expect(romajiSearchWords([tok('最終', 'さいしゅう'), tok('人類', 'じんるい')])).toEqual(['saishuu', 'saishu', 'jinrui']);
  });
  it('英字の語はそのまま使う', () => {
    expect(romajiSearchWords([tok('Hello', 'Hello'), tok('世界', 'せかい')])).toEqual(['hello', 'sekai']);
  });
});

describe('normalizeRomaji と romajiSimilarity', () => {
  it('ヘボン式と訓令式、長音の書き方をそろえる', () => {
    expect(normalizeRomaji('Saishuu Jinrui')).toBe(normalizeRomaji('saisyu jinrui'));
    expect(normalizeRomaji('Gunjō')).toBe(normalizeRomaji('gunjou'));
  });
  it('空白の位置が違っても同じとみなす', () => {
    expect(romajiSimilarity('doku hana', 'Dokuhana')).toBe(1);
  });
  it('前後に別の文字が付いた登録も同じとみなす', () => {
    expect(romajiSimilarity('yoru ni kakeru', 'YOASOBI - Yoru ni Kakeru')).toBe(1);
    expect(romajiSimilarity('kaibutsu', '怪物 (Kaibutsu)')).toBe(1);
  });
  it('連濁のような小さな違いは近いとみなし、別の曲は遠いとみなす', () => {
    expect(romajiSimilarity('doku hana', 'Dokubana')).toBeGreaterThanOrEqual(0.65);
    expect(romajiSimilarity('yoru ni kakeru', 'Gunjou')).toBeLessThan(0.65);
  });
  it('カタカナ語のローマ字と英語のつづりの違いは、子音の並びで近いとみなす', () => {
    expect(romajiSimilarity('sutorippaa ni eikou o', 'Stripper Ni Eikou Wo')).toBeGreaterThanOrEqual(0.65);
    expect(romajiSimilarity('toumei booi', 'Toumei Girl (透明ガール)')).toBeLessThan(0.65);
    expect(romajiSimilarity('koi no mae nara e', 'Koi no sarigiwa')).toBeLessThan(0.65);
  });
  it('日本語だけの曲名は 0 にする', () => {
    expect(romajiSimilarity('kaibutsu', '怪物')).toBe(0);
  });
});

describe('isAlphabetOnly', () => {
  it.each([['Pretender', true], ['ATARASHII GAKKO!', true], ['Official髭男dism', false], ['夜に駆ける', false]])(
    '%s は %s', (s, v) => expect(isAlphabetOnly(s)).toBe(v),
  );
});
