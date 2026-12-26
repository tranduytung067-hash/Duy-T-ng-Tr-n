import React, { useState, useRef } from 'react';
import { X, Smartphone, Copy, Check, ExternalLink, ShieldCheck, KeyRound } from 'lucide-react';
import { useDialogFocus } from '../utils/useDialogFocus';

interface AndroidWidgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
  userDisplayName: string;
  userRole: string;
}

interface PairingResult {
  code: string;
  expiresAt: string;
  deepLink: string;
  serverUrl: string;
}

export default function AndroidWidgetModal({
  isOpen,
  onClose,
  userEmail,
  userDisplayName,
  userRole,
}: AndroidWidgetModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  useDialogFocus(isOpen, modalRef, onClose);

  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pairing, setPairing] = useState<PairingResult | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'server' | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setPassword('');
    setError('');
    setPairing(null);
    onClose();
  };

  const handleCreatePairCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Vui lòng nhập mật khẩu để xác nhận tạo mã ghép nối.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/widget/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.code) {
        setError(data?.error || 'Không thể tạo mã ghép nối. Vui lòng kiểm tra lại mật khẩu.');
        return;
      }
      setPairing({
        code: String(data.code),
        expiresAt: String(data.expiresAt || ''),
        deepLink: String(data.deepLink || ''),
        serverUrl: String(data.serverUrl || window.location.origin),
      });
      setPassword(''); // Clear immediately from component memory
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string, field: 'code' | 'server') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard blocked silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onClick={handleClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="android-widget-modal-title"
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#064e48] to-[#078D68] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="android-widget-modal-title" className="text-base font-bold leading-tight truncate">
                Widget Màn Hình Chính Android
              </h2>
              <p className="text-[11px] text-emerald-100 truncate">
                Dành cho Samsung One UI • Cỡ 4×3
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 leading-relaxed">
              Tài khoản <span className="font-semibold">{userDisplayName}</span> ({userRole}).
              Ứng dụng Widget chỉ lưu mã phiên bảo mật trong Android Keystore, không lưu mật khẩu trên điện thoại.
            </div>
          </div>

          {!pairing ? (
            <form onSubmit={handleCreatePairCode} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Xác nhận mật khẩu để tạo mã ghép nối dùng 1 lần (5 phút)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu đăng nhập Sale Update"
                    autoComplete="current-password"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              {error && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#078D68] hover:bg-[#067556] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {loading ? 'Đang tạo mã ghép nối...' : 'Tạo mã ghép nối Widget'}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700">
                  Mã ghép nối (có hiệu lực 5 phút, dùng 1 lần):
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 break-all select-all">
                    {pairing.code}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(pairing.code, 'code')}
                    className="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedField === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'code' ? 'Đã chép' : 'Chép'}
                  </button>
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                  <span className="truncate">Máy chủ: {pairing.serverUrl}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(pairing.serverUrl, 'server')}
                    className="text-emerald-700 hover:underline font-medium shrink-0 cursor-pointer"
                  >
                    {copiedField === 'server' ? 'Đã chép' : 'Chép URL'}
                  </button>
                </div>
              </div>

              <a
                href={pairing.deepLink}
                className="w-full py-2.5 px-4 rounded-xl bg-[#064e48] hover:bg-[#043a35] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Mở ứng dụng Widget &amp; ghép nối
              </a>

              <button
                type="button"
                onClick={() => setPairing(null)}
                className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Tạo mã mới
              </button>
            </div>
          )}

          {/* Quick guide */}
          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs text-slate-600 leading-relaxed">
            <div className="font-semibold text-slate-800">Cách thêm Widget lên màn hình Samsung:</div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Cài đặt ứng dụng bổ trợ <span className="font-medium text-slate-800">Sale Update Widget</span> trên điện thoại Android.</li>
              <li>Mở ứng dụng và đăng nhập hoặc dán mã ghép nối ở trên.</li>
              <li>Nhấn giữ vùng trống trên màn hình chính Samsung → chọn <span className="font-medium text-slate-800">Widget</span> → <span className="font-medium text-slate-800">Sale Update</span> (4×3).</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
