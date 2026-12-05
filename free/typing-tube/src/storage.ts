// 譜面を localStorage に保存し、JSON ファイルとの間で読み書きする。
import type { Chart, ChartLine } from './types';

const KEY = 'typing-tube:charts';
// ログアウト中などに消した譜面の ID。次に同期したとき、クラウドからも消す
const DELETED_KEY = 'typing-tube:deleted';

type Listener = { saved: (chart: Chart) => void; deleted: (id: string) => void };
const listeners: Listener[] = [];

// 譜面の保存と削除を知らせてもらう。クラウド同期が使う
export function onChartsChanged(listener: Listener): void {
  listeners.push(listener);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function loadCharts(): Chart[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Chart[]) : [];
  } catch {
    return [];
  }
}

function saveAll(charts: Chart[]): void {
  localStorage.setItem(KEY, JSON.stringify(charts));
}

export function saveChart(chart: Chart): void {
  chart.updatedAt = Date.now();
  const charts = loadCharts();
  const i = charts.findIndex((c) => c.id === chart.id);
  if (i >= 0) charts[i] = chart;
  else charts.push(chart);
  saveAll(charts);
  for (const l of listeners) l.saved(chart);
}

export function deleteChart(id: string): void {
  saveAll(loadCharts().filter((c) => c.id !== id));
  saveDeletedIds([...new Set([...loadDeletedIds(), id])]);
  for (const l of listeners) l.deleted(id);
}

// 同期の結果で手元の譜面を置き換える。知らせは出さない
export function replaceCharts(charts: Chart[]): void {
  saveAll(charts);
}

export function loadDeletedIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DELETED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function saveDeletedIds(ids: string[]): void {
  if (ids.length === 0) localStorage.removeItem(DELETED_KEY);
  else localStorage.setItem(DELETED_KEY, JSON.stringify(ids));
}

// 手元とクラウドの譜面を合わせる。同じ ID なら updatedAt が新しい方を残す。
// 手元で消した ID は両方から外す。upload はクラウドに書き込む譜面、remove はクラウドから消す ID。
export function mergeCharts(
  local: Chart[],
  remote: Chart[],
  deletedIds: string[],
): { charts: Chart[]; upload: Chart[]; remove: string[] } {
  const deleted = new Set(deletedIds);
  const remoteById = new Map(remote.map((c) => [c.id, c]));
  const charts: Chart[] = [];
  const upload: Chart[] = [];
  for (const l of local) {
    if (deleted.has(l.id)) continue;
    const r = remoteById.get(l.id);
    remoteById.delete(l.id);
    if (r && (r.updatedAt ?? 0) > (l.updatedAt ?? 0)) {
      charts.push(r);
    } else {
      charts.push(l);
      if (!r || (l.updatedAt ?? 0) > (r.updatedAt ?? 0)) upload.push(l);
    }
  }
  for (const r of remoteById.values()) if (!deleted.has(r.id)) charts.push(r);
  const remove = remote.filter((r) => deleted.has(r.id)).map((r) => r.id);
  return { charts, upload, remove };
}

// JSON の中身を確かめて譜面にする。形が違えば例外を投げる。
export function parseChartJson(text: string): Chart {
  const d = JSON.parse(text);
  if (!d || !Array.isArray(d.lines)) throw new Error('lines がありません');
  const lines: ChartLine[] = d.lines.map((l: Partial<ChartLine>, i: number) => {
    if (typeof l.time !== 'number') throw new Error(`${i + 1} 行目の time が数値ではありません`);
    return { time: l.time, lyric: String(l.lyric ?? ''), kana: String(l.kana ?? '') };
  });
  return {
    id: newId(),
    title: String(d.title ?? '無題'),
    videoId: String(d.videoId ?? ''),
    offset: Number(d.offset ?? 0),
    lines: lines.sort((a, b) => a.time - b.time),
  };
}

export function downloadChart(chart: Chart): void {
  const { id: _id, updatedAt: _updatedAt, ...rest } = chart;
  const blob = new Blob([JSON.stringify(rest, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${chart.title || 'chart'}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
