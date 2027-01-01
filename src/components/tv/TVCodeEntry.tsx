import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { fetchBroadcast } from '../../services/broadcast';

interface Props {
  onJoin: (code: string) => void;
  onBack: () => void;
}

export function TVCodeEntry({ onJoin, onBack }: Props) {
  const [value, setValue]     = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function handleSubmit() {
    if (value.length < 6) return;
    setError(null);
    setLoading(true);
    try {
      const payload = await fetchBroadcast(value.toUpperCase());
      if (!payload) {
        setError('Broadcast not found. Check the code and try again.');
      } else {
        onJoin(value.toUpperCase());
      }
    } catch {
      setError('Could not connect. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-black min-h-screen flex flex-col">
      {/* Back button */}
      <div className="px-4 pt-12">
        <button
          onClick={onBack}
          className="glass-pill flex items-center gap-1 px-3 py-1.5 text-sm text-white"
        >
          <ChevronLeft size={16} />
          <span className="text-xs font-medium">Back</span>
        </button>
      </div>

      {/* Centered card */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-sm w-full glass-card p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white mb-2">Join Live Broadcast</h1>
            <p className="text-sm text-ios-l2">Enter the 6-character room code</p>
          </div>

          <input
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
              setError(null);
            }}
            placeholder="A B C 1 2 3"
            maxLength={6}
            className="w-full bg-transparent text-2xl font-mono text-center text-white tracking-widest uppercase outline-none border-b-2 border-white/20 focus:border-ios-blue pb-2 transition-colors placeholder:text-white/20"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
          />

          {error && (
            <p className="text-xs text-ios-red text-center">{error}</p>
          )}

          <button
            onClick={handleSubmit}
            disabled={value.length < 6 || loading}
            className="w-full py-3.5 text-[15px] font-semibold text-white glass-btn-primary disabled:opacity-40"
          >
            {loading ? 'Connecting…' : 'Watch Live'}
          </button>
        </div>
      </div>
    </div>
  );
}
