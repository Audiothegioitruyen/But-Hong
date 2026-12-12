import React, { useState } from 'react';
import {
  X,
  Cloud,
  LogIn,
  LogOut,
  RefreshCw,
  UserCheck
} from 'lucide-react';
import { User } from 'firebase/auth';
import { loginWithGoogle, logoutFirebase } from '../services/firebase';

interface FirebaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

export const FirebaseModal: React.FC<FirebaseModalProps> = ({
  isOpen,
  onClose,
  user,
  onNotify
}) => {
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const u = await loginWithGoogle();
      onNotify(`Đã đăng nhập tài khoản ${u.displayName || u.email}!`, 'success');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể đăng nhập Google.';
      onNotify(msg, 'warning');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logoutFirebase();
      onNotify('Đã đăng xuất tài khoản Google.', 'success');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi đăng xuất!';
      onNotify(msg, 'warning');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                Tài Khoản Google
              </h3>
              <p className="text-[11px] text-accent-700">
                Quản lý phiên đăng nhập và đồng bộ truyện
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-xs text-stone-700">
          {user ? (
            <div className="p-4 rounded-xl border border-accent-200 bg-accent-50/50 space-y-3">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Avatar'}
                    className="w-11 h-11 rounded-full border border-accent-300 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-accent-600 text-white flex items-center justify-center font-bold text-base">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-stone-900 truncate">
                      {user.displayName || 'Tác giả'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-semibold shrink-0">
                      <UserCheck className="w-3 h-3" /> Đang hoạt động
                    </span>
                  </div>
                  <p className="text-stone-600 truncate">{user.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={handleGoogleLogin}
                  className="px-3 py-2 font-semibold text-accent-700 bg-white hover:bg-accent-50 border border-accent-200 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoggingIn ? 'animate-spin' : ''}`} />
                  Đổi tài khoản khác
                </button>

                <button
                  type="button"
                  onClick={handleGoogleLogout}
                  className="px-3 py-2 font-semibold text-stone-700 bg-white hover:bg-stone-100 border border-stone-200 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Đăng xuất
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl border border-accent-200 bg-accent-50/40 text-center space-y-3">
              <p className="text-sm font-bold text-stone-900">Chưa đăng nhập tài khoản Google</p>
              <p className="text-stone-600 leading-relaxed">
                Đăng nhập để lưu trữ tủ truyện và tùy chọn giao diện của bạn.
              </p>
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                {isLoggingIn ? 'Đang kết nối Google...' : 'Đăng nhập bằng Google'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
