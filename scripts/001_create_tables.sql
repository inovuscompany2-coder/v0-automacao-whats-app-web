-- Tabela de perfis de usuario
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

-- Trigger para criar perfil automaticamente
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Tabela de sessoes WhatsApp (multiplas por usuario)
create table if not exists public.whatsapp_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phone_number text,
  session_name text not null,
  is_connected boolean default false,
  qr_code text,
  connected_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.whatsapp_sessions enable row level security;

create policy "sessions_select_own" on public.whatsapp_sessions for select using (auth.uid() = user_id);
create policy "sessions_insert_own" on public.whatsapp_sessions for insert with check (auth.uid() = user_id);
create policy "sessions_update_own" on public.whatsapp_sessions for update using (auth.uid() = user_id);
create policy "sessions_delete_own" on public.whatsapp_sessions for delete using (auth.uid() = user_id);

-- Tabela de fluxos de mensagem
create table if not exists public.message_flows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  messages jsonb not null default '[]'::jsonb, -- Array de mensagens com variacoes
  delay_between_messages integer default 2000, -- ms entre mensagens do fluxo
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.message_flows enable row level security;

create policy "flows_select_own" on public.message_flows for select using (auth.uid() = user_id);
create policy "flows_insert_own" on public.message_flows for insert with check (auth.uid() = user_id);
create policy "flows_update_own" on public.message_flows for update using (auth.uid() = user_id);
create policy "flows_delete_own" on public.message_flows for delete using (auth.uid() = user_id);

-- Tabela de listas de contatos
create table if not exists public.contact_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  contacts jsonb not null default '[]'::jsonb, -- Array de numeros
  total_contacts integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.contact_lists enable row level security;

create policy "lists_select_own" on public.contact_lists for select using (auth.uid() = user_id);
create policy "lists_insert_own" on public.contact_lists for insert with check (auth.uid() = user_id);
create policy "lists_update_own" on public.contact_lists for update using (auth.uid() = user_id);
create policy "lists_delete_own" on public.contact_lists for delete using (auth.uid() = user_id);

-- Tabela de disparos (campanhas)
create table if not exists public.dispatches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.whatsapp_sessions(id) on delete set null,
  flow_id uuid references public.message_flows(id) on delete set null,
  list_id uuid references public.contact_lists(id) on delete set null,
  name text,
  status text default 'pending', -- pending, running, paused, completed, cancelled
  total_contacts integer default 0,
  sent_count integer default 0,
  error_count integer default 0,
  delay_between_contacts integer default 5000, -- ms entre contatos
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.dispatches enable row level security;

create policy "dispatches_select_own" on public.dispatches for select using (auth.uid() = user_id);
create policy "dispatches_insert_own" on public.dispatches for insert with check (auth.uid() = user_id);
create policy "dispatches_update_own" on public.dispatches for update using (auth.uid() = user_id);
create policy "dispatches_delete_own" on public.dispatches for delete using (auth.uid() = user_id);

-- Tabela de historico de envios (cada mensagem enviada)
create table if not exists public.sent_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dispatch_id uuid references public.dispatches(id) on delete cascade,
  session_id uuid references public.whatsapp_sessions(id) on delete set null,
  phone_number text not null,
  phone_formatted text, -- numero formatado para display
  message_content text, -- conteudo enviado
  status text default 'sent', -- sent, delivered, read, error
  has_responded boolean default false,
  response_at timestamp with time zone,
  error_message text,
  sent_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.sent_messages enable row level security;

create policy "sent_select_own" on public.sent_messages for select using (auth.uid() = user_id);
create policy "sent_insert_own" on public.sent_messages for insert with check (auth.uid() = user_id);
create policy "sent_update_own" on public.sent_messages for update using (auth.uid() = user_id);
create policy "sent_delete_own" on public.sent_messages for delete using (auth.uid() = user_id);

-- Indices para melhor performance
create index if not exists idx_sessions_user on public.whatsapp_sessions(user_id);
create index if not exists idx_flows_user on public.message_flows(user_id);
create index if not exists idx_lists_user on public.contact_lists(user_id);
create index if not exists idx_dispatches_user on public.dispatches(user_id);
create index if not exists idx_sent_user on public.sent_messages(user_id);
create index if not exists idx_sent_phone on public.sent_messages(phone_number);
create index if not exists idx_sent_dispatch on public.sent_messages(dispatch_id);
