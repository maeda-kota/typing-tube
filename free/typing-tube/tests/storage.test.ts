import { describe, expect, it } from 'vitest';
import { mergeCharts } from '../src/storage';
import type { Chart } from '../src/types';

const chart = (id: string, updatedAt?: number, title = id): Chart => ({ id, title, videoId: '', offset: 0, lines: [], updatedAt });

describe('mergeCharts', () => {
  it('片方にしかない譜面は両方にそろえる', () => {
    const r = mergeCharts([chart('a', 1)], [chart('b', 1)], []);
    expect(r.charts.map((c) => c.id)).toEqual(['a', 'b']);
    expect(r.upload.map((c) => c.id)).toEqual(['a']);
    expect(r.remove).toEqual([]);
  });

  it('同じ ID なら新しい方を残し、手元が新しいときだけ書き込む', () => {
    const r = mergeCharts([chart('a', 2, '手元'), chart('b', 1, '手元')], [chart('a', 1, 'クラウド'), chart('b', 3, 'クラウド')], []);
    expect(r.charts.map((c) => c.title)).toEqual(['手元', 'クラウド']);
    expect(r.upload.map((c) => c.id)).toEqual(['a']);
  });

  it('時刻が同じなら書き込まない。updatedAt のない古い譜面も扱える', () => {
    const r = mergeCharts([chart('a', 5), chart('b')], [chart('a', 5), chart('b')], []);
    expect(r.charts).toHaveLength(2);
    expect(r.upload).toEqual([]);
  });

  it('手元で消した譜面は、手元にもクラウドにも残さない', () => {
    const r = mergeCharts([chart('a', 1)], [chart('b', 1), chart('c', 1)], ['b', 'x']);
    expect(r.charts.map((c) => c.id)).toEqual(['a', 'c']);
    expect(r.remove).toEqual(['b']);
  });
});
