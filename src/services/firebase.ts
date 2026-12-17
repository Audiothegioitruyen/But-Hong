import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  collection,
  query,
  where,
  limit,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Story, Chapter } from '../types/story';
import { ThemeSettings } from './theme';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Kiểm tra kết nối Firestore khi khởi chạy
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Không tạo dữ liệu ảo mặc định; người dùng tự tạo tác phẩm mới của riêng mình
const LEGACY_SAMPLE_STORY_ID = 'story-default-01';
const LEGACY_SAMPLE_STORY_TITLE = 'Hồng Nhan Như Mộng: Kiếm Vũ Loạn Phong Vân';

function isUntouchedLegacySample(story: Story): boolean {
  return story.id === LEGACY_SAMPLE_STORY_ID && story.title === LEGACY_SAMPLE_STORY_TITLE;
}

function getStorageKeys(uid?: string | null) {
  const scope = uid ? `user_${uid}` : 'guest';
  return {
    stories: `but_sang_tac_stories_${scope}`,
    chapters: `but_sang_tac_chapters_${scope}`,
    activeStory: `but_sang_tac_active_story_${scope}`,
    activeChapter: `but_sang_tac_active_chapter_${scope}`
  };
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    callback(user);
  });
}

export async function loginWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function logoutFirebase(): Promise<void> {
  await signOut(auth);
}

// Lấy ID Token mới nhất của tài khoản Google đang đăng nhập
export async function getCurrentUserToken(): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken();
}

export function saveActiveSelection(storyId: string, chapterId?: string, uid?: string | null) {
  try {
    const keys = getStorageKeys(uid);
    if (storyId) localStorage.setItem(keys.activeStory, storyId);
    if (chapterId) localStorage.setItem(keys.activeChapter, chapterId);
  } catch {
    // ignore
  }
}

export function loadActiveSelection(uid?: string | null): {
  storyId: string | null;
  chapterId: string | null;
} {
  try {
    const keys = getStorageKeys(uid);
    return {
      storyId: localStorage.getItem(keys.activeStory),
      chapterId: localStorage.getItem(keys.activeChapter)
    };
  } catch {
    return { storyId: null, chapterId: null };
  }
}

export function loadLocalStories(uid?: string | null): {
  stories: Story[];
  chapters: Record<string, Chapter[]>;
} {
  try {
    const keys = getStorageKeys(uid);
    const rawStories = localStorage.getItem(keys.stories);
    const rawChapters = localStorage.getItem(keys.chapters);

    if (!rawStories) {
      return { stories: [], chapters: {} };
    }

    const parsedStories: Story[] = JSON.parse(rawStories);
    const stories = parsedStories.filter((s) => !isUntouchedLegacySample(s));
    const chapters: Record<string, Chapter[]> = rawChapters ? JSON.parse(rawChapters) : {};
    if (stories.length !== parsedStories.length) {
      delete chapters[LEGACY_SAMPLE_STORY_ID];
      saveLocalStories(stories, chapters, uid);
    }
    return { stories, chapters };
  } catch {
    return { stories: [], chapters: {} };
  }
}

export function saveLocalStories(
  stories: Story[],
  chapters: Record<string, Chapter[]>,
  uid?: string | null
) {
  try {
    const keys = getStorageKeys(uid);
    localStorage.setItem(keys.stories, JSON.stringify(stories));
    localStorage.setItem(keys.chapters, JSON.stringify(chapters));
  } catch (err) {
    console.warn('Lỗi ghi LocalStorage:', err);
  }
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function sanitizeStoryForFirestore(story: Story, uid: string) {
  return {
    id: story.id,
    ownerId: uid,
    title: (story.title || 'Truyện chưa đặt tên').slice(0, 300),
    genre: (story.genre || '').slice(0, 200),
    tone: (story.tone || '').slice(0, 500),
    synopsis: (story.synopsis || '').slice(0, 10000),
    authorNotes: (story.authorNotes || '').slice(0, 5000),
    characters: (story.characters || []).slice(0, 100).map((c) => ({
      id: (c.id || '').slice(0, 128),
      name: (c.name || '').slice(0, 200),
      pronouns: (c.pronouns || '').slice(0, 300),
      traits: (c.traits || '').slice(0, 2000),
      role: (c.role || '').slice(0, 200),
      relationship: (c.relationship || '').slice(0, 1000),
      notes: (c.notes || '').slice(0, 2000)
    })),
    plotLore: {
      pastEventsSummary: (story.plotLore?.pastEventsSummary || '').slice(0, 20000),
      currentArcGoal: (story.plotLore?.currentArcGoal || '').slice(0, 5000),
      resolvedEvents: (story.plotLore?.resolvedEvents || '').slice(0, 20000),
      worldRules: (story.plotLore?.worldRules || '').slice(0, 20000)
    },
    ...(story.activeChapterId ? { activeChapterId: story.activeChapterId.slice(0, 128) } : {})
  };
}

function sanitizeChapterForFirestore(chap: Chapter, uid: string) {
  return {
    id: chap.id,
    storyId: chap.storyId,
    ownerId: uid,
    order: Math.max(0, Math.min(10000, Number(chap.order) || 1)),
    title: (chap.title || 'Chương mới').slice(0, 300),
    content: (chap.content || '').slice(0, 500000),
    wordCount: Math.max(0, Math.min(500000, Number(chap.wordCount) || 0))
  };
}

// Tải toàn bộ truyện và chương từ Firestore cho đúng người dùng đang đăng nhập
export async function loadStoriesFromFirestore(
  user: User
): Promise<{ stories: Story[]; chapters: Record<string, Chapter[]> } | null> {
  const storiesPath = `users/${user.uid}/stories`;
  try {
    const storiesQuery = query(
      collection(db, storiesPath),
      where('ownerId', '==', user.uid),
      limit(100)
    );
    const storiesSnap = await getDocs(storiesQuery);
    if (storiesSnap.empty) return { stories: [], chapters: {} };

    const cloudStories: Story[] = [];
    const cloudChapters: Record<string, Chapter[]> = {};

    for (const storyDoc of storiesSnap.docs) {
      const raw = storyDoc.data();
      const storyData: Story = {
        id: raw.id || storyDoc.id,
        title: raw.title || 'Truyện chưa đặt tên',
        genre: raw.genre || '',
        tone: raw.tone || '',
        synopsis: raw.synopsis || '',
        authorNotes: raw.authorNotes || '',
        characters: Array.isArray(raw.characters) ? raw.characters : [],
        plotLore: raw.plotLore || {
          pastEventsSummary: '',
          currentArcGoal: '',
          resolvedEvents: '',
          worldRules: ''
        },
        activeChapterId: raw.activeChapterId,
        createdAt: toMillis(raw.createdAt),
        updatedAt: toMillis(raw.updatedAt)
      };
      if (isUntouchedLegacySample(storyData)) {
        continue;
      }
      cloudStories.push(storyData);

      const chapsPath = `users/${user.uid}/stories/${storyDoc.id}/chapters`;
      try {
        const chapsQuery = query(
          collection(db, chapsPath),
          where('ownerId', '==', user.uid),
          limit(500)
        );
        const chapsSnap = await getDocs(chapsQuery);
        const chaps: Chapter[] = [];
        chapsSnap.forEach((cDoc) => {
          const cRaw = cDoc.data();
          chaps.push({
            id: cRaw.id || cDoc.id,
            storyId: cRaw.storyId || storyDoc.id,
            order: Number(cRaw.order) || 1,
            title: cRaw.title || 'Chương mới',
            content: cRaw.content || '',
            wordCount: Number(cRaw.wordCount) || 0,
            createdAt: toMillis(cRaw.createdAt),
            updatedAt: toMillis(cRaw.updatedAt)
          });
        });
        chaps.sort((a, b) => a.order - b.order);
        cloudChapters[storyDoc.id] = chaps;
      } catch (chapErr) {
        handleFirestoreError(chapErr, OperationType.LIST, chapsPath);
      }
    }

    cloudStories.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return { stories: cloudStories, chapters: cloudChapters };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storiesPath);
  }
}

// Lưu truyện & chương lên Firestore đúng tài khoản Google đang đăng nhập
export async function syncStoryToFirestore(
  user: User | null,
  story: Story,
  chapters: Chapter[]
): Promise<{ syncedToCloud: boolean; message: string }> {
  const uid = user?.uid || null;
  const localData = loadLocalStories(uid);
  const updatedStory: Story = { ...story, updatedAt: Date.now() };
  const existingStoryIndex = localData.stories.findIndex((s) => s.id === story.id);
  if (existingStoryIndex >= 0) {
    localData.stories[existingStoryIndex] = updatedStory;
  } else {
    localData.stories.unshift(updatedStory);
  }
  localData.chapters[story.id] = chapters;
  saveLocalStories(localData.stories, localData.chapters, uid);

  if (!user) {
    return {
      syncedToCloud: false,
      message: `Đã lưu tạm trên thiết bị. Hãy đăng nhập Google để lưu riêng theo tài khoản của bạn!`
    };
  }

  const storyPath = `users/${user.uid}/stories/${story.id}`;
  try {
    const storyRef = doc(db, 'users', user.uid, 'stories', story.id);
    const existingStorySnap = await getDoc(storyRef);
    const cleanStory = sanitizeStoryForFirestore(updatedStory, user.uid);

    const batch = writeBatch(db);
    if (existingStorySnap.exists()) {
      batch.update(storyRef, {
        title: cleanStory.title,
        genre: cleanStory.genre,
        tone: cleanStory.tone,
        synopsis: cleanStory.synopsis,
        characters: cleanStory.characters,
        plotLore: cleanStory.plotLore,
        ...(cleanStory.activeChapterId ? { activeChapterId: cleanStory.activeChapterId } : {}),
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(storyRef, {
        ...cleanStory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    for (const chap of chapters) {
      const chapRef = doc(db, 'users', user.uid, 'stories', story.id, 'chapters', chap.id);
      const cleanChap = sanitizeChapterForFirestore(chap, user.uid);
      const chapExists = existingStorySnap.exists() ? (await getDoc(chapRef)).exists() : false;

      if (chapExists) {
        batch.update(chapRef, {
          order: cleanChap.order,
          title: cleanChap.title,
          content: cleanChap.content,
          wordCount: cleanChap.wordCount,
          updatedAt: serverTimestamp()
        });
      } else {
        batch.set(chapRef, {
          ...cleanChap,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    }

    await batch.commit();

    return {
      syncedToCloud: true,
      message: `Đã lưu truyện "${story.title}" vào tài khoản ${user.email}!`
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, storyPath);
  }
}

// Xóa chương khỏi Firestore & Local
export async function deleteChapterFromDb(
  user: User | null,
  storyId: string,
  chapterId: string
): Promise<void> {
  if (!user) return;
  const path = `users/${user.uid}/stories/${storyId}/chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'stories', storyId, 'chapters', chapterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Xóa truyện khỏi Firestore & Local
export async function deleteStoryFromDb(
  user: User | null,
  storyId: string
): Promise<void> {
  const uid = user?.uid || null;
  const localData = loadLocalStories(uid);
  localData.stories = localData.stories.filter((s) => s.id !== storyId);
  delete localData.chapters[storyId];
  saveLocalStories(localData.stories, localData.chapters, uid);

  if (user) {
    const storyPath = `users/${user.uid}/stories/${storyId}`;
    try {
      const chapsQuery = query(
        collection(db, 'users', user.uid, 'stories', storyId, 'chapters'),
        where('ownerId', '==', user.uid)
      );
      const chapsSnap = await getDocs(chapsQuery);
      const batch = writeBatch(db);
      chapsSnap.forEach((cDoc) => batch.delete(cDoc.ref));
      batch.delete(doc(db, 'users', user.uid, 'stories', storyId));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, storyPath);
    }
  }
}

// Lưu tùy chọn màu giao diện riêng cho từng tài khoản Google
export async function syncThemeToFirestore(
  user: User,
  settings: ThemeSettings
): Promise<void> {
  const prefPath = `users/${user.uid}/preferences/theme`;
  try {
    const prefRef = doc(db, 'users', user.uid, 'preferences', 'theme');
    const snap = await getDoc(prefRef);
    const safeMode: 'light' | 'warm' | 'dark' =
      settings.surfaceMode === 'warm' || settings.surfaceMode === 'dark'
        ? settings.surfaceMode
        : 'light';
    const payload = {
      presetId: (settings.presetId || 'pink').slice(0, 50),
      customHex: (settings.customHex || '#db2777').slice(0, 16),
      surfaceMode: safeMode,
      updatedAt: serverTimestamp()
    };
    if (snap.exists()) {
      await updateDoc(prefRef, payload);
    } else {
      await setDoc(prefRef, {
        ownerId: user.uid,
        ...payload
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prefPath);
  }
}

export async function loadThemeFromFirestore(user: User): Promise<ThemeSettings | null> {
  const prefPath = `users/${user.uid}/preferences/theme`;
  try {
    const prefRef = doc(db, 'users', user.uid, 'preferences', 'theme');
    const snap = await getDoc(prefRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      presetId: data.presetId || 'pink',
      customHex: data.customHex || '#db2777',
      surfaceMode: data.surfaceMode || 'light'
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, prefPath);
  }
}
