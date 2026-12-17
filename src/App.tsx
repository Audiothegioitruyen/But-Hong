import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles,
  LogIn,
  Palette,
  Loader2,
  HelpCircle,
  BookPlus,
  BookOpen,
  Menu
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Editor } from './components/Editor';
import { StoryContext } from './components/StoryContext';
import { Toast } from './components/Toast';
import { ConfirmModal } from './components/ConfirmModal';
import { FirebaseModal } from './components/FirebaseModal';
import { ExportModal } from './components/ExportModal';
import { DeploymentGuideModal } from './components/DeploymentGuideModal';
import { ThemeModal } from './components/ThemeModal';
import { NewStoryModal } from './components/NewStoryModal';
import { UserGuideModal } from './components/UserGuideModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Story, Chapter, ToastMessage } from './types/story';
import {
  loadLocalStories,
  saveLocalStories,
  syncStoryToFirestore,
  loadStoriesFromFirestore,
  deleteStoryFromDb,
  deleteChapterFromDb,
  subscribeAuthState,
  loginWithGoogle,
  logoutFirebase,
  saveActiveSelection,
  loadActiveSelection,
  loadThemeFromFirestore,
  syncThemeToFirestore
} from './services/firebase';
import {
  ThemeSettings,
  loadThemeSettings,
  saveThemeSettings,
  applyThemeToDocument
} from './services/theme';
import { User } from 'firebase/auth';

function formatFriendlyFirebaseError(err: unknown): string {
  if (err instanceof Error) {
    if (err.message.includes('auth/popup-blocked')) {
      return 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Nếu bạn mở link trong Zalo/Facebook, hãy chọn "Mở bằng trình duyệt" (Chrome hoặc Safari) rồi thử lại.';
    }
    if (err.message.includes('auth/unauthorized-domain')) {
      return 'Tên miền này chưa được cấp quyền đăng nhập trong Firebase Console (Authorized Domains).';
    }
    try {
      const parsed = JSON.parse(err.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('permission-denied') || parsed.error.includes('insufficient permissions')) {
          return 'Tài khoản chưa được cấp quyền hoặc phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
        }
        return parsed.error;
      }
    } catch {
      return err.message;
    }
    return err.message;
  }
  return 'Không thể kết nối máy chủ lưu trữ.';
}

export default function App() {
  // Dữ liệu Truyện và Chương (cô lập theo từng UID Google)
  const [stories, setStories] = useState<Story[]>([]);
  const [activeStoryId, setActiveStoryId] = useState<string>('');
  const [chaptersMap, setChaptersMap] = useState<Record<string, Chapter[]>>({});
  const [activeChapterId, setActiveChapterId] = useState<string>('');

  // Tùy chọn màu giao diện
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() => loadThemeSettings());

  // Trạng thái giao diện
  const [isContextPanelOpen, setIsContextPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Trạng thái xác thực từng người dùng Google
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Trạng thái các Modal
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isDeployGuideOpen, setIsDeployGuideOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isNewStoryModalOpen, setIsNewStoryModalOpen] = useState(false);
  const [isUserGuideOpen, setIsUserGuideOpen] = useState(false);

  // Modal xác nhận xóa
  const [confirmModalState, setConfirmModalState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Tham chiếu tránh auto-save khi không có thay đổi & tránh race-condition khi chuyển tài khoản
  const hasUnsavedChanges = useRef(false);
  const activeUidRef = useRef<string | null>(null);

  // Áp dụng màu giao diện khi khởi động và khi thay đổi
  useEffect(() => {
    applyThemeToDocument(themeSettings);
  }, [themeSettings]);

  // Hiển thị thông báo (Toast) - Lỗi & cảnh báo luôn dùng nền vàng (amber), không dùng đỏ
  const showNotification = useCallback(
    (message: string, type: 'success' | 'warning' | 'error' = 'success', detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type, detail }]);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleChangeTheme = (next: ThemeSettings) => {
    setThemeSettings(next);
    saveThemeSettings(next, user?.uid);
    applyThemeToDocument(next);
    if (user) {
      syncThemeToFirestore(user, next).catch((err) => {
        showNotification(
          'Chưa đồng bộ được màu lên đám mây',
          'warning',
          formatFriendlyFirebaseError(err)
        );
      });
    }
  };

  // Lắng nghe trạng thái đăng nhập Google và tải dữ liệu riêng cho đúng UID đó
  useEffect(() => {
    const unsubscribe = subscribeAuthState(async (currentUser) => {
      const nextUid = currentUser?.uid || null;
      activeUidRef.current = nextUid;
      setUser(currentUser);
      hasUnsavedChanges.current = false;
      setLastSavedAt(null);

      if (!currentUser) {
        setStories([]);
        setChaptersMap({});
        setActiveStoryId('');
        setActiveChapterId('');
        setThemeSettings(loadThemeSettings(null));
        setAuthReady(true);
        return;
      }

      // 1. Nạp màu giao diện riêng của tài khoản Google này
      const localTheme = loadThemeSettings(currentUser.uid);
      setThemeSettings(localTheme);
      try {
        const cloudTheme = await loadThemeFromFirestore(currentUser);
        if (activeUidRef.current !== currentUser.uid) return;
        if (cloudTheme) {
          setThemeSettings(cloudTheme);
          saveThemeSettings(cloudTheme, currentUser.uid);
        }
      } catch (err) {
        console.warn('Không tải được màu giao diện từ Cloud:', err);
      }

      // 2. Nạp tủ truyện & chương riêng của tài khoản Google này
      const localData = loadLocalStories(currentUser.uid);
      let finalStories = localData.stories;
      let finalChapters = localData.chapters;

      try {
        const cloud = await loadStoriesFromFirestore(currentUser);
        if (activeUidRef.current !== currentUser.uid) return;

        if (cloud && cloud.stories.length > 0) {
          const mergedMap = new Map<string, Story>();
          const mergedChapters: Record<string, Chapter[]> = { ...localData.chapters };

          for (const ls of localData.stories) {
            mergedMap.set(ls.id, ls);
          }
          for (const cs of cloud.stories) {
            const existing = mergedMap.get(cs.id);
            if (!existing || (cs.updatedAt || 0) >= (existing.updatedAt || 0)) {
              mergedMap.set(cs.id, cs);
              if (cloud.chapters[cs.id]?.length) {
                mergedChapters[cs.id] = cloud.chapters[cs.id];
              }
            }
          }

          finalStories = Array.from(mergedMap.values()).sort(
            (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
          );
          finalChapters = mergedChapters;
          saveLocalStories(finalStories, finalChapters, currentUser.uid);
        } else if (finalStories.length > 0) {
          // Tài khoản mới lần đầu đăng nhập: đồng bộ truyện mẫu khởi đầu lên Cloud riêng
          const firstStory = finalStories[0];
          const firstChaps = finalChapters[firstStory.id] || [];
          await syncStoryToFirestore(currentUser, firstStory, firstChaps);
        }
      } catch (err) {
        showNotification(
          'Đang dùng bản lưu cục bộ của tài khoản',
          'warning',
          formatFriendlyFirebaseError(err)
        );
      }

      if (activeUidRef.current !== currentUser.uid) return;

      setStories(finalStories);
      setChaptersMap(finalChapters);

      // 3. Khôi phục truyện và chương đang viết dở của người dùng này
      const savedSelection = loadActiveSelection(currentUser.uid);
      const targetStory =
        finalStories.find((s) => s.id === savedSelection.storyId) || finalStories[0];

      if (targetStory) {
        setActiveStoryId(targetStory.id);
        const storyChaps = finalChapters[targetStory.id] || [];
        const targetChap =
          storyChaps.find((c) => c.id === savedSelection.chapterId) ||
          storyChaps.find((c) => c.id === targetStory.activeChapterId) ||
          storyChaps[0];
        setActiveChapterId(targetChap?.id || '');
      } else {
        setActiveStoryId('');
        setActiveChapterId('');
      }

      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [showNotification]);

  // Ghi nhớ lựa chọn truyện & chương hiện tại theo từng tài khoản Google
  useEffect(() => {
    if (user && activeStoryId) {
      saveActiveSelection(activeStoryId, activeChapterId, user.uid);
    }
  }, [user, activeStoryId, activeChapterId]);

  // Lấy truyện và chương đang chọn (không dùng dữ liệu ảo nếu chưa có truyện)
  const activeStory: Story | null =
    stories.find((s) => s.id === activeStoryId) || stories[0] || null;
  const currentChapters = activeStory ? chaptersMap[activeStory.id] || [] : [];
  const activeChapter: Chapter | null =
    currentChapters.find((c) => c.id === activeChapterId) || currentChapters[0] || null;

  // Lưu dữ liệu (Firestore đúng UID + LocalStorage riêng UID)
  const handleSave = useCallback(
    async (silent = false) => {
      if (!activeStory || !user) return;
      setIsSaving(true);
      try {
        const storyToSave: Story = {
          ...activeStory,
          activeChapterId: activeChapter?.id,
          updatedAt: Date.now()
        };
        const result = await syncStoryToFirestore(user, storyToSave, currentChapters);
        setStories((prev) => prev.map((s) => (s.id === storyToSave.id ? storyToSave : s)));
        setLastSavedAt(Date.now());
        hasUnsavedChanges.current = false;
        if (!silent) {
          showNotification('Đã lưu truyện thành công!', 'success', result.message);
        }
      } catch (err) {
        showNotification(
          'Chưa đồng bộ được lên Cloud (đã giữ bản sao trên máy)',
          'warning',
          formatFriendlyFirebaseError(err)
        );
      } finally {
        setIsSaving(false);
      }
    },
    [activeStory, activeChapter?.id, currentChapters, user, showNotification]
  );

  // Cơ chế TỰ ĐỘNG LƯU (Auto-save) mỗi 30 giây
  useEffect(() => {
    if (!user) return;
    const autoSaveInterval = setInterval(() => {
      if (hasUnsavedChanges.current && activeStory) {
        handleSave(true);
      }
    }, 30000);

    return () => clearInterval(autoSaveInterval);
  }, [handleSave, activeStory, user]);

  // Cập nhật truyện (Story Context / Bible)
  const handleUpdateStory = (updated: Story) => {
    hasUnsavedChanges.current = true;
    setStories((prev) => {
      const nextStories = prev.map((s) => (s.id === updated.id ? updated : s));
      saveLocalStories(nextStories, chaptersMap, user?.uid);
      return nextStories;
    });
  };

  // Cập nhật nội dung một chương
  const handleUpdateChapter = (updatedChap: Chapter) => {
    hasUnsavedChanges.current = true;
    const now = Date.now();
    setChaptersMap((prev) => {
      const list = prev[updatedChap.storyId] || [];
      const updatedList = list.map((c) => (c.id === updatedChap.id ? updatedChap : c));
      const nextMap = { ...prev, [updatedChap.storyId]: updatedList };
      setStories((prevStories) => {
        const nextStories = prevStories.map((s) =>
          s.id === updatedChap.storyId
            ? { ...s, updatedAt: now, activeChapterId: updatedChap.id }
            : s
        );
        saveLocalStories(nextStories, nextMap, user?.uid);
        return nextStories;
      });
      return nextMap;
    });
  };

  // Chọn một truyện khác từ Tủ truyện (lưu truyện hiện tại trước khi chuyển)
  const handleSelectStory = async (storyId: string) => {
    if (storyId === activeStoryId) return;
    if (hasUnsavedChanges.current) {
      await handleSave(true);
    }
    const chosenStory = stories.find((s) => s.id === storyId);
    const chaps = chaptersMap[storyId] || [];
    const targetChap = chaps.find((c) => c.id === chosenStory?.activeChapterId) || chaps[0];

    setActiveStoryId(storyId);
    if (targetChap) {
      setActiveChapterId(targetChap.id);
    }
    if (chosenStory) {
      showNotification(`Đang mở truyện "${chosenStory.title}"`, 'success');
    }
  };

  // Tạo truyện mới từ modal (lưu truyện hiện tại trước rồi mở truyện mới)
  const handleCreateStoryWithDetails = async (data: {
    title: string;
    genre: string;
    tone: string;
    synopsis: string;
    authorNotes?: string;
  }) => {
    if (activeStory && hasUnsavedChanges.current) {
      await handleSave(true);
    }

    const newStoryId = `story-${Date.now()}`;
    const newChapId = `chap-${Date.now()}`;
    const now = Date.now();

    const newChapter: Chapter = {
      id: newChapId,
      storyId: newStoryId,
      order: 1,
      title: 'Chương 1',
      content: '',
      wordCount: 0,
      createdAt: now,
      updatedAt: now
    };

    const newStory: Story = {
      id: newStoryId,
      title: data.title,
      genre: data.genre,
      tone: data.tone,
      synopsis: data.synopsis || '',
      authorNotes: data.authorNotes || '',
      characters: [],
      plotLore: {
        pastEventsSummary: '',
        currentArcGoal: '',
        resolvedEvents: '',
        worldRules: ''
      },
      activeChapterId: newChapId,
      createdAt: now,
      updatedAt: now
    };

    const updatedStories = [newStory, ...stories];
    const updatedChaptersMap = { ...chaptersMap, [newStoryId]: [newChapter] };

    setStories(updatedStories);
    setChaptersMap(updatedChaptersMap);
    setActiveStoryId(newStoryId);
    setActiveChapterId(newChapId);

    saveLocalStories(updatedStories, updatedChaptersMap, user?.uid);
    saveActiveSelection(newStoryId, newChapId, user?.uid);

    try {
      await syncStoryToFirestore(user, newStory, [newChapter]);
      showNotification(
        `Đã tạo truyện mới "${data.title}"!`,
        'success',
        'Truyện trước đó của bạn vẫn nằm an toàn trong Tủ truyện.'
      );
    } catch (err) {
      showNotification(
        `Đã tạo truyện "${data.title}" (chờ đồng bộ Cloud)`,
        'warning',
        formatFriendlyFirebaseError(err)
      );
    }
  };

  // Yêu cầu xóa truyện (Popup xác nhận)
  const handleRequestDeleteStory = (storyId: string, title: string) => {
    setConfirmModalState({
      isOpen: true,
      title: 'Xóa tác phẩm này?',
      message: `Bạn có chắc chắn muốn xóa bộ truyện "${title}" cùng toàn bộ các chương và bối cảnh nhân vật? Hành động này không thể hoàn tác.`,
      onConfirm: async () => {
        try {
          await deleteStoryFromDb(user, storyId);
        } catch (err) {
          showNotification(
            'Đã xóa bản cục bộ, chưa xóa được trên Cloud',
            'warning',
            formatFriendlyFirebaseError(err)
          );
        }

        const filteredStories = stories.filter((s) => s.id !== storyId);
        const nextChaptersMap = { ...chaptersMap };
        delete nextChaptersMap[storyId];

        if (filteredStories.length > 0) {
          setStories(filteredStories);
          setChaptersMap(nextChaptersMap);
          saveLocalStories(filteredStories, nextChaptersMap, user?.uid);
          const nextStory = filteredStories[0];
          setActiveStoryId(nextStory.id);
          const chaps = nextChaptersMap[nextStory.id] || [];
          setActiveChapterId(chaps[0]?.id || '');
        } else {
          setStories([]);
          setChaptersMap({});
          saveLocalStories([], {}, user?.uid);
          setActiveStoryId('');
          setActiveChapterId('');
        }

        setConfirmModalState((prev) => ({ ...prev, isOpen: false }));
        showNotification(`Đã xóa bộ truyện "${title}".`, 'warning');
      }
    });
  };

  // Tạo chương mới
  const handleCreateChapter = () => {
    if (!activeStory) return;
    const currentList = chaptersMap[activeStory.id] || [];
    const newOrder = currentList.length + 1;
    const newChapId = `chap-${Date.now()}`;
    const now = Date.now();

    const newChapter: Chapter = {
      id: newChapId,
      storyId: activeStory.id,
      order: newOrder,
      title: `Chương ${newOrder}`,
      content: '',
      wordCount: 0,
      createdAt: now,
      updatedAt: now
    };

    const nextList = [...currentList, newChapter];
    const nextMap = { ...chaptersMap, [activeStory.id]: nextList };
    setChaptersMap(nextMap);
    setActiveChapterId(newChapId);
    saveLocalStories(stories, nextMap, user?.uid);
    hasUnsavedChanges.current = true;
    showNotification(`Đã thêm Chương ${newOrder} vào truyện!`, 'success');
  };

  // Yêu cầu xóa chương (Popup xác nhận)
  const handleRequestDeleteChapter = (chapterId: string, title: string) => {
    if (!activeStory) return;
    const currentList = chaptersMap[activeStory.id] || [];
    if (currentList.length <= 1) {
      showNotification('Không thể xóa chương duy nhất của truyện!', 'warning');
      return;
    }

    setConfirmModalState({
      isOpen: true,
      title: 'Xóa chương này?',
      message: `Bạn có chắc chắn muốn xóa "${title}"? Toàn bộ văn bản của chương này sẽ bị mất.`,
      onConfirm: async () => {
        try {
          await deleteChapterFromDb(user, activeStory.id, chapterId);
        } catch (err) {
          showNotification(
            'Đã xóa chương ở bản cục bộ',
            'warning',
            formatFriendlyFirebaseError(err)
          );
        }

        const filteredList = currentList.filter((c) => c.id !== chapterId);
        const nextMap = { ...chaptersMap, [activeStory.id]: filteredList };
        setChaptersMap(nextMap);
        if (activeChapterId === chapterId) {
          setActiveChapterId(filteredList[0].id);
        }
        saveLocalStories(stories, nextMap, user?.uid);
        hasUnsavedChanges.current = true;
        setConfirmModalState((prev) => ({ ...prev, isOpen: false }));
        showNotification(`Đã xóa chương "${title}".`, 'warning');
      }
    });
  };

  // Yêu cầu xóa nhân vật (Popup xác nhận)
  const handleRequestDeleteCharacter = (characterId: string, charName: string) => {
    if (!activeStory) return;
    setConfirmModalState({
      isOpen: true,
      title: 'Xóa nhân vật khỏi Bách khoa toàn thư?',
      message: `Xóa "${charName}" sẽ khiến AI không còn tham chiếu ma trận xưng hô của nhân vật này trong các lần viết sau.`,
      onConfirm: () => {
        const nextChars = activeStory.characters.filter((c) => c.id !== characterId);
        handleUpdateStory({ ...activeStory, characters: nextChars });
        setConfirmModalState((prev) => ({ ...prev, isOpen: false }));
        showNotification(`Đã xóa nhân vật "${charName}" khỏi Story Bible.`, 'warning');
      }
    });
  };

  // Đăng nhập bằng Google tại màn hình cổng
  const handleGateGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const signedUser = await loginWithGoogle();
      showNotification(
        `Chào mừng ${signedUser.displayName || signedUser.email}!`,
        'success'
      );
    } catch (err) {
      showNotification(
        'Chưa thể đăng nhập Google',
        'warning',
        formatFriendlyFirebaseError(err)
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Đăng xuất tài khoản Google
  const handleLogout = async () => {
    if (hasUnsavedChanges.current) {
      await handleSave(true);
    }
    await logoutFirebase();
    showNotification('Đã đăng xuất tài khoản Google.', 'success');
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-stone-100 font-sans text-stone-900 selection:bg-accent-200 selection:text-accent-900">
      {/* Toast Notification Container (Strictly yellow for warnings/errors, accent for success) */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />

      {!authReady ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-linear-to-br from-accent-50 via-white to-stone-100 p-6">
          <div className="w-12 h-12 rounded-2xl bg-accent-600 text-white flex items-center justify-center shadow-lg shadow-accent-500/20 mb-4">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <p className="text-sm font-bold text-stone-800">Đang khởi tạo không gian sáng tác...</p>
          <p className="text-xs text-stone-500 mt-1">Kiểm tra phiên đăng nhập Google của bạn</p>
        </div>
      ) : !user ? (
        <div className="flex-1 flex items-center justify-center bg-linear-to-br from-accent-50 via-white to-stone-100 p-6 overflow-y-auto">
          <div className="max-w-md w-full bg-white border border-accent-200 rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-accent-600 text-white flex items-center justify-center shadow-md shadow-accent-500/20">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-stone-900 tracking-tight">
                    Bút Sáng Tác AI
                  </h1>
                  <p className="text-xs text-accent-700 font-medium">
                    Trợ Lý Viết Tiểu Thuyết & Story Bible
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsUserGuideOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-accent-700 bg-white hover:bg-accent-50 border border-accent-200 rounded-xl transition-colors cursor-pointer"
                  title="Hướng dẫn sử dụng chi tiết"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Hướng dẫn</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsThemeModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-accent-700 bg-white hover:bg-accent-50 border border-accent-200 rounded-xl transition-colors cursor-pointer"
                  title="Chọn màu giao diện yêu thích"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Màu</span>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <h2 className="text-base font-bold text-stone-900">
                  Đăng nhập để vào tủ truyện của bạn
                </h2>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Đăng nhập bằng tài khoản Google để lưu lại các tác phẩm, bối cảnh nhân vật và
                  tiếp tục viết bất cứ lúc nào.
                </p>
              </div>

              <button
                type="button"
                disabled={isLoggingIn}
                onClick={handleGateGoogleLogin}
                className="w-full py-3 px-4 rounded-2xl bg-accent-600 hover:bg-accent-700 active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-accent-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang kết nối Google...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Đăng nhập bằng tài khoản Google</span>
                  </>
                )}
              </button>

              <PWAInstallButton variant="banner" />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Lớp phủ mờ khi mở Sidebar trên điện thoại */}
          {isMobileSidebarOpen && (
            <div
              className="fixed inset-0 z-30 bg-stone-900/40 backdrop-blur-xs lg:hidden"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
          )}

          {/* Sidebar bên trái: Dạng ngăn kéo trên điện thoại, cố định trên máy tính */}
          <div
            className={`fixed inset-y-0 left-0 z-40 w-[86vw] max-w-80 transform transition-transform duration-200 ease-out lg:static lg:w-80 lg:translate-x-0 h-full shrink-0 ${
              isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <Sidebar
              stories={stories}
              chaptersMap={chaptersMap}
              activeStoryId={activeStory?.id || ''}
              chapters={currentChapters}
              activeChapterId={activeChapter?.id || ''}
              user={user}
              isSaving={isSaving}
              onSaveStory={() => handleSave(false)}
              onSelectStory={(storyId) => {
                handleSelectStory(storyId);
                setIsMobileSidebarOpen(false);
              }}
              onCreateStory={() => {
                setIsMobileSidebarOpen(false);
                setIsNewStoryModalOpen(true);
              }}
              onRequestDeleteStory={handleRequestDeleteStory}
              onSelectChapter={(id) => {
                setActiveChapterId(id);
                setIsMobileSidebarOpen(false);
                if (activeStory) {
                  handleUpdateStory({ ...activeStory, activeChapterId: id });
                }
              }}
              onCreateChapter={handleCreateChapter}
              onRequestDeleteChapter={handleRequestDeleteChapter}
              onOpenFirebaseModal={() => {
                setIsMobileSidebarOpen(false);
                setIsFirebaseModalOpen(true);
              }}
              onOpenThemeModal={() => {
                setIsMobileSidebarOpen(false);
                setIsThemeModalOpen(true);
              }}
              onOpenUserGuide={() => {
                setIsMobileSidebarOpen(false);
                setIsUserGuideOpen(true);
              }}
              onOpenDeployGuide={() => {
                setIsMobileSidebarOpen(false);
                setIsDeployGuideOpen(true);
              }}
              onOpenExportModal={() => {
                setIsMobileSidebarOpen(false);
                setIsExportModalOpen(true);
              }}
              onLogout={handleLogout}
              onCloseMobile={() => setIsMobileSidebarOpen(false)}
            />
          </div>

          {/* Khung chính ở giữa: Giao diện soạn thảo văn bản Editor hoặc Màn hình bắt đầu trống */}
          <main className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
            {activeStory && activeChapter ? (
              <Editor
                story={activeStory}
                chapter={activeChapter}
                chapters={currentChapters}
                isContextPanelOpen={isContextPanelOpen}
                onToggleContextPanel={() => setIsContextPanelOpen(!isContextPanelOpen)}
                onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
                onUpdateChapter={handleUpdateChapter}
                onSaveManual={() => handleSave(false)}
                isSaving={isSaving}
                lastSavedAt={lastSavedAt}
                onNotify={showNotification}
                surfaceMode={themeSettings.surfaceMode}
              />
            ) : (
              <div className="flex-1 flex flex-col bg-linear-to-br from-accent-50/50 via-white to-stone-50 overflow-y-auto">
                <div className="lg:hidden px-4 py-3 bg-white border-b border-accent-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-accent-50 hover:text-accent-700 rounded-xl cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                    <span>Menu & Tủ truyện</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <PWAInstallButton variant="compact" />
                    <button
                      type="button"
                      onClick={() => setIsUserGuideOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-accent-700 bg-accent-50 rounded-xl cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Hướng dẫn</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
                  <div className="max-w-md w-full bg-white border border-accent-200 rounded-3xl shadow-xl p-6 sm:p-8 text-center space-y-5">
                    <div className="w-14 h-14 rounded-2xl bg-accent-100 text-accent-700 flex items-center justify-center mx-auto">
                      <BookOpen className="w-7 h-7" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-lg font-extrabold text-stone-900">
                        Tủ truyện của bạn đang trống
                      </h2>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        Hãy tạo tác phẩm đầu tiên để bắt đầu viết truyện cùng Bách khoa toàn thư bối cảnh và trợ lý AI.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsNewStoryModalOpen(true)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-accent-600 hover:bg-accent-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <BookPlus className="w-4 h-4" />
                        <span>Tạo tác phẩm đầu tiên</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsUserGuideOpen(true)}
                        className="py-2.5 px-4 rounded-xl bg-accent-50 hover:bg-accent-100 text-accent-800 border border-accent-200 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>Hướng dẫn chi tiết</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Lớp phủ mờ khi mở Bảng bối cảnh trên điện thoại */}
          {isContextPanelOpen && activeStory && (
            <div
              className="fixed inset-0 z-30 bg-stone-900/40 backdrop-blur-xs lg:hidden"
              onClick={() => setIsContextPanelOpen(false)}
            />
          )}

          {/* Panel bên phải: Bách khoa toàn thư bối cảnh (Story Bible) */}
          {isContextPanelOpen && activeStory && (
            <aside className="fixed inset-y-0 right-0 z-40 w-[92vw] max-w-96 lg:static lg:w-96 lg:z-auto h-full flex flex-col shrink-0 animate-in slide-in-from-right duration-200 shadow-2xl lg:shadow-none">
              <StoryContext
                story={activeStory}
                chapters={currentChapters}
                onUpdateStory={handleUpdateStory}
                onRequestDeleteCharacter={handleRequestDeleteCharacter}
                onNotify={showNotification}
                onClosePanel={() => setIsContextPanelOpen(false)}
              />
            </aside>
          )}
        </>
      )}

      {/* Modal Tùy chỉnh màu giao diện */}
      <ThemeModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        themeSettings={themeSettings}
        onChangeTheme={handleChangeTheme}
      />

      {/* Modal Tạo truyện mới */}
      <NewStoryModal
        isOpen={isNewStoryModalOpen}
        onClose={() => setIsNewStoryModalOpen(false)}
        onCreate={handleCreateStoryWithDetails}
      />

      {/* Modal Hướng dẫn chi tiết sử dụng phần mềm */}
      <UserGuideModal
        isOpen={isUserGuideOpen}
        onClose={() => setIsUserGuideOpen(false)}
      />

      {/* Modal xác nhận xóa */}
      <ConfirmModal
        isOpen={confirmModalState.isOpen}
        title={confirmModalState.title}
        message={confirmModalState.message}
        onConfirm={confirmModalState.onConfirm}
        onCancel={() => setConfirmModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Modal Quản lý Tài khoản Google */}
      <FirebaseModal
        isOpen={isFirebaseModalOpen}
        onClose={() => setIsFirebaseModalOpen(false)}
        user={user}
        onNotify={showNotification}
      />

      {/* Modal Xuất file (TXT & DOCX) */}
      {activeStory && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          story={activeStory}
          chapters={currentChapters}
          currentChapter={activeChapter || undefined}
          onNotify={showNotification}
        />
      )}

      {/* Modal Hướng dẫn Deploy Vercel */}
      <DeploymentGuideModal
        isOpen={isDeployGuideOpen}
        onClose={() => setIsDeployGuideOpen(false)}
        onNotify={showNotification}
      />
    </div>
  );
}
