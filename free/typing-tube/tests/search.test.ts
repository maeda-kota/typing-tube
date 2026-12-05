import { describe, expect, it } from 'vitest';
import { matchesQuery, normalizeForSearch } from '../src/search';

describe('normalizeForSearch', () => {
  it('全角半角、大文字小文字、カタカナ、記号の違いをそろえる', () => {
    expect(normalizeForSearch('ＰＲＥＴＥＮＤＥＲ')).toBe('pretender');
    expect(normalizeForSearch('ミックスナッツ')).toBe('みっくすなっつ');
    expect(normalizeForSearch('I LOVE...')).toBe('ilove');
    expect(normalizeForSearch('愛なんだが・・・')).toBe('愛なんだが');
  });
});

describe('matchesQuery', () => {
  it('空の検索語はすべてに当てはまる', () => {
    expect(matchesQuery('', 'Pretender')).toBe(true);
    expect(matchesQuery('   ', 'Pretender')).toBe(true);
  });

  it('曲名かアーティスト名のどちらかに含まれれば当てはまる', () => {
    expect(matchesQuery('pretender', 'Pretender', 'Official髭男dism')).toBe(true);
    expect(matchesQuery('髭男', 'Pretender', 'Official髭男dism')).toBe(true);
    expect(matchesQuery('みっくす', 'ミックスナッツ')).toBe(true);
    expect(matchesQuery('毒花', 'Pretender', 'Official髭男dism')).toBe(false);
  });

  it('空白で区切った語はすべて含まれている必要がある', () => {
    expect(matchesQuery('髭男 subtitle', 'Subtitle', 'Official髭男dism')).toBe(true);
    expect(matchesQuery('髭男 毒花', 'Subtitle', 'Official髭男dism')).toBe(false);
  });
});
