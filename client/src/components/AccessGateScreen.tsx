import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, Sparkles } from 'lucide-react';

interface Props {
  keyHint?: string;
  initialError?: string | null;
  onUnlock: (key: string) => Promise<void>;
}

export const AccessGateScreen: React.FC<Props> = ({ keyHint, initialError, onUnlock }) => {
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError || null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = key.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onUnlock(trimmed);
      setKey('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '密钥验证失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100vw',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background:
          'radial-gradient(circle at 22% 18%, rgba(212, 163, 89, 0.14), transparent 44%), radial-gradient(circle at 82% 84%, rgba(75, 163, 155, 0.12), transparent 48%), #0B0F17',
        color: '#EDE5D2',
      }}
    >
      <div
        className="section-card"
        style={{
          width: '100%',
          maxWidth: 440,
          padding: '28px 26px',
          borderRadius: 16,
          border: '1px solid rgba(212, 163, 89, 0.36)',
          background: 'rgba(15, 20, 30, 0.94)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65), 0 0 40px rgba(212, 163, 89, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(212,163,89,0.28), rgba(75,163,155,0.2))',
              border: '1px solid rgba(212,163,89,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Lock size={20} color="#E8BE76" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <h1 className="serif" style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#F7EFE0' }}>
                织世沙盘 · 私人门禁
              </h1>
              <Sparkles size={14} color="#E8BE76" />
            </div>
            <div style={{ fontSize: 12, color: '#9BA4B5', marginTop: 2 }}>
              Worldloom Private Server Access Gate
            </div>
          </div>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: 12.8, lineHeight: 1.65, color: '#C6D0DF' }}>
          此服务器已启用高强度访问密钥保护，所有沙盘推演、角色对话、存档与大模型算力均仅对持密钥者开放。
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 11.5, color: '#D4A359', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
              <KeyRound size={12} />
              私人访问密钥（Access Key）
            </span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                className="input mono"
                type={showKey ? 'text' : 'password'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="请输入服务器部署时生成的访问密钥…"
                autoFocus
                autoComplete="current-password"
                disabled={busy}
                style={{ width: '100%', paddingRight: 38, fontSize: 13 }}
              />
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowKey((v) => !v)}
                style={{ position: 'absolute', right: 4, padding: 5 }}
                title={showKey ? '隐藏密钥' : '显示密钥'}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </label>

          {error && (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: 'rgba(224, 90, 71, 0.14)',
                border: '1px solid rgba(224, 90, 71, 0.45)',
                color: '#FFB4A8',
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || !key.trim()}
            style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 13.5, fontWeight: 700 }}
          >
            <ShieldCheck size={15} />
            {busy ? '正在校验密钥…' : '解锁进入织世沙盘'}
          </button>
        </form>

        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: '1px solid rgba(232, 223, 200, 0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 11,
            color: '#8894A8',
          }}
        >
          <span>HttpOnly 签名会话 · 防爆破限流</span>
          <span>{keyHint || '服务端受保护'}</span>
        </div>
      </div>
    </div>
  );
};
