// Google でログインしたとき、保存した譜面を Firestore の users/{uid}/charts に置き、どの PC でも同じ譜面を使えるようにする。
// ここに置いた譜面は本人しか読めない (firestore.rules)。歌詞を含むので、みんなの譜面とは別の場所にしている。
import { cloudEnabled, firebase, type FirebaseHandles } from './cloud';
import { loadCharts, loadDeletedIds, mergeCharts, onChartsChanged, replaceCharts, saveDeletedIds } from './storage';
import type { Chart } from './types';

export interface Account {
  name: string; // 画面に出す名前かメールアドレス
}

// Google でログインしている人の uid。匿名ログインやログアウト中は null
let signedInUid: string | null = null;

function accountOf(h: FirebaseHandles): Account | null {
  const user = h.auth.currentUser;
  if (!user || user.isAnonymous) return null;
  signedInUid = user.uid;
  const p = user.providerData[0];
  return { name: user.displayName ?? p?.displayName ?? user.email ?? p?.email ?? 'Google アカウント' };
}

// いまのログイン状態。Firebase が使えないときやログインしていないときは null
export async function currentAccount(): Promise<Account | null> {
  if (!cloudEnabled) return null;
  return accountOf(await firebase());
}

// Google でログインする。匿名で使っていた ID はできるだけ引き継ぎ、共有した譜面を自分のものとして扱えるようにする
export async function signInWithGoogle(): Promise<Account | null> {
  const h = await firebase();
  const { authMod, auth } = h;
  const provider = new authMod.GoogleAuthProvider();
  const user = auth.currentUser;
  if (user?.isAnonymous) {
    try {
      await authMod.linkWithPopup(user, provider);
    } catch (err) {
      // その Google アカウントを別の PC ですでに使っていれば、そちらでログインする
      const code = (err as { code?: string }).code;
      const cred = authMod.GoogleAuthProvider.credentialFromError(err as Parameters<typeof authMod.GoogleAuthProvider.credentialFromError>[0]);
      if (code === 'auth/credential-already-in-use' && cred) await authMod.signInWithCredential(auth, cred);
      else throw err;
    }
  } else {
    await authMod.signInWithPopup(auth, provider);
  }
  return accountOf(h);
}

// ログアウトする。このブラウザに保存した譜面は残す
export async function signOut(): Promise<void> {
  const { authMod, auth } = await firebase();
  await authMod.signOut(auth);
  signedInUid = null;
}

function chartsCollection(h: FirebaseHandles, uid: string) {
  return h.fs.collection(h.db, 'users', uid, 'charts');
}

// Firestore は undefined を受け付けないので、JSON にして落とす
function toDoc(chart: Chart): Record<string, unknown> {
  return JSON.parse(JSON.stringify(chart)) as Record<string, unknown>;
}

// 手元とクラウドの譜面を合わせ、両方を同じ内容にする
export async function syncCharts(): Promise<void> {
  const h = await firebase();
  if (!accountOf(h) || !signedInUid) return;
  const uid = signedInUid;
  const snap = await h.fs.getDocs(chartsCollection(h, uid));
  const remote = snap.docs.map((d) => ({ ...(d.data() as Chart), id: d.id }));
  const { charts, upload, remove } = mergeCharts(loadCharts(), remote, loadDeletedIds());
  replaceCharts(charts);
  await Promise.all([
    ...upload.map((c) => h.fs.setDoc(h.fs.doc(chartsCollection(h, uid), c.id), toDoc(c))),
    ...remove.map((id) => h.fs.deleteDoc(h.fs.doc(chartsCollection(h, uid), id))),
  ]);
  saveDeletedIds([]);
}

// 保存と削除のたびに、ログイン中ならクラウドにも反映する。失敗しても手元には残り、次の同期で合わせる
onChartsChanged({
  saved: (chart) => {
    const uid = signedInUid;
    if (!uid) return;
    void firebase()
      .then((h) => h.fs.setDoc(h.fs.doc(chartsCollection(h, uid), chart.id), toDoc(chart)))
      .catch((err: Error) => console.warn('譜面をクラウドに保存できませんでした', err));
  },
  deleted: (id) => {
    const uid = signedInUid;
    if (!uid) return;
    void firebase()
      .then((h) => h.fs.deleteDoc(h.fs.doc(chartsCollection(h, uid), id)))
      .then(() => saveDeletedIds(loadDeletedIds().filter((x) => x !== id)))
      .catch((err: Error) => console.warn('譜面をクラウドから消せませんでした', err));
  },
});
