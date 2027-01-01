import { createClient } from '@supabase/supabase-js';
import type { Tournament } from '../types';
import { computeStandings } from '../engine/standings';

const url      = import.meta.env.VITE_SUPABASE_URL      as string | undefined;
const anonKey  = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseAvailable = !!(url && anonKey);
export const supabase = supabaseAvailable
  ? createClient(url!, anonKey!)
  : null;

export function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export function generateHostToken(): string {
  return crypto.randomUUID();
}

export interface BroadcastPayload {
  tournamentName: string;
  format: string;
  currentRoundNumber: number;
  totalRounds: number;
  rounds: Tournament['rounds'];
  standings: ReturnType<typeof computeStandings>;
  players: Tournament['players'];
  status: Tournament['status'];
  timerEndsAt: string | null;
  roundDurationSec: number;
  updatedAt: string;
}

export function buildPayload(t: Tournament, timerEndsAt: string | null = null): BroadcastPayload {
  return {
    tournamentName: t.name,
    format: t.format,
    currentRoundNumber: t.rounds.length,
    totalRounds: t.totalRounds,
    rounds: t.rounds,
    standings: computeStandings(t),
    players: t.players,
    status: t.status,
    timerEndsAt,
    roundDurationSec: t.scoringMode === 'timed' ? (t.roundDurationSec ?? 0) : 0,
    updatedAt: new Date().toISOString(),
  };
}

export async function startBroadcast(code: string, hostToken: string, payload: BroadcastPayload) {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase.from('live_broadcasts').insert({ code, host_token: hostToken, payload });
  if (error) throw error;
}

export async function updateBroadcast(code: string, hostToken: string, payload: BroadcastPayload) {
  if (!supabase) return;
  await supabase
    .from('live_broadcasts')
    .update({ payload, updated_at: new Date().toISOString() })
    .eq('code', code)
    .eq('host_token', hostToken);
}

export async function stopBroadcast(code: string, hostToken: string) {
  if (!supabase) return;
  await supabase.from('live_broadcasts').delete().eq('code', code).eq('host_token', hostToken);
}

export async function fetchBroadcast(code: string): Promise<BroadcastPayload | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from('live_broadcasts')
    .select('payload')
    .eq('code', code)
    .single();
  return data ? (data.payload as BroadcastPayload) : null;
}

export function subscribeToBroadcast(
  code: string,
  onUpdate: (payload: BroadcastPayload) => void,
): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`broadcast:${code}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'live_broadcasts', filter: `code=eq.${code}` },
      (change) => {
        if (change.new?.payload) onUpdate(change.new.payload as BroadcastPayload);
      },
    )
    .subscribe();
  return () => { supabase!.removeChannel(channel); };
}
