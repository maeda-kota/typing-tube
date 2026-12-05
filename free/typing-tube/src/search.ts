// 曲リストと保存した譜面の絞り込み。全角半角、大文字小文字、カタカナとひらがな、空白と記号の違いは無視する。

export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・･.…'’"“”!！?？、。,()（）[\]［］「」『』\/-]/g, '');
}

// 空白で区切った語がすべて、texts のどれかに含まれていれば true。
export function matchesQuery(query: string, ...texts: string[]): boolean {
  const target = texts.map(normalizeForSearch).join('\n');
  return query
    .split(/\s+/)
    .map(normalizeForSearch)
    .filter((w) => w)
    .every((w) => target.includes(w));
}
