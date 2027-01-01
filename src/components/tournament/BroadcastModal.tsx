import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Tournament } from '../../types';
import {
  supabaseAvailable,
  generateCode,
  generateHostToken,
  buildPayload,
  startBroadcast,
  stopBroadcast,
} from '../../services/broadcast';

interface Props {
  tournament: Tournament;
  onClose: () => void;
}

interface StoredBroadcast {
  code: string;
  hostToken: string;
}

export function BroadcastModal({ tournament, onClose }: Props) {
  const [active, setActive]     = useState(false);
  const [code, setCode]         = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [copied, setCopied]     = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const storageKey = `broadcast:${tournament.id}`;

  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as StoredBroadcast;
        setCode(parsed.code);
        setHostToken(parsed.hostToken);
        setActive(true);
      } catch {
        localStorage.removeItem(storageKey);
      }
    }
  }, [storageKey]);

  const tvUrl = code ? `https://americano.fadlisamaai.com/#tv/${code}` : '';

  async function handleStart() {
    setError(null);
    setStarting(true);
    try {
      const newCode  = generateCode();
      const newToken = generateHostToken();
      await startBroadcast(newCode, newToken, buildPayload(tournament));
      localStorage.setItem(storageKey, JSON.stringify({ code: newCode, hostToken: newToken }));
      setCode(newCode);
      setHostToken(newToken);
      setActive(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start broadcast');
    } finally {
      setStarting(false);
    }
  }

  async function handleStop() {
    if (code && hostToken) {
      await stopBroadcast(code, hostToken);
      localStorage.removeItem(storageKey);
    }
    setActive(false);
    setCode(null);
    setHostToken(null);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: ignore
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-5 bg-black/60 backdrop-blur-sm">
      <div className="max-w-[360px] w-full rounded-[24px] p-5 glass-card">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">Live Broadcast</h2>
          <button
            onClick={onClose}
            className="glass-pill w-8 h-8 flex items-center justify-center text-ios-l2"
          >
            <X size={16} />
          </button>
        </div>

        {/* Supabase not configured */}
        {!supabaseAvailable && (
          <div
            className="rounded-2xl p-4 text-sm text-ios-l2"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.10)',
            }}
          >
            Supabase not set up. Add{' '}
            <code className="text-ios-l1 font-mono text-xs">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-ios-l1 font-mono text-xs">VITE_SUPABASE_ANON_KEY</code> to enable
            live broadcasting.
          </div>
        )}

        {/* Inactive state */}
        {supabaseAvailable && !active && (
          <div className="space-y-4">
            <p className="text-sm text-ios-l2">
              Project live scores to a TV or let players follow along on their phones.
            </p>
            {error && (
              <p className="text-xs text-ios-red">{error}</p>
            )}
            <button
              onClick={handleStart}
              disabled={starting}
              className="w-full py-3.5 text-[15px] font-semibold text-white glass-btn-primary disabled:opacity-60"
            >
              {starting ? 'Starting…' : 'Go Live'}
            </button>
          </div>
        )}

        {/* Active state */}
        {supabaseAvailable && active && code && (
          <div className="space-y-4">
            {/* Live indicator */}
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full bg-green-400 shrink-0"
                style={{ boxShadow: '0 0 6px rgba(52,211,153,0.8)', animation: 'pulse 2s infinite' }}
              />
              <span className="text-sm font-semibold text-green-400">Broadcasting Live</span>
            </div>

            {/* Room code */}
            <div className="text-center">
              <div
                className="text-3xl font-bold tracking-[0.25em] text-white font-mono py-3"
              >
                {code}
              </div>
              <p className="text-xs text-ios-l3 break-all">{tvUrl}</p>
            </div>

            {/* Copy link */}
            <button
              onClick={handleCopy}
              className="w-full py-2.5 text-sm font-medium text-white glass-pill"
            >
              {copied ? 'Copied!' : 'Copy Link'}
            </button>

            {/* QR code */}
            <div className="flex justify-center">
              <QRCodeSVG
                value={tvUrl}
                size={140}
                bgColor="transparent"
                fgColor="#FFFFFF"
              />
            </div>

            {/* Stop button */}
            <button
              onClick={handleStop}
              className="w-full py-3 text-sm font-semibold text-red-400 rounded-full"
              style={{
                background: 'rgba(255,59,48,0.12)',
                border: '1px solid rgba(255,59,48,0.25)',
              }}
            >
              Stop Broadcast
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
