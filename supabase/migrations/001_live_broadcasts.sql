create table if not exists live_broadcasts (
  code        text primary key,
  host_token  text not null,
  payload     jsonb not null,
  updated_at  timestamptz default now()
);

alter table live_broadcasts enable row level security;

create policy "public_read"   on live_broadcasts for select using (true);
create policy "public_insert" on live_broadcasts for insert with check (true);
create policy "public_update" on live_broadcasts for update using (true) with check (true);
create policy "public_delete" on live_broadcasts for delete using (true);

alter publication supabase_realtime add table live_broadcasts;
