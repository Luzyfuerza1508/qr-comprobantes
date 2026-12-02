-- =====================================================
-- QR dinámicos para comprobantes - Esquema Supabase
-- Pegar completo en: Supabase > SQL Editor > Run
-- =====================================================

create extension if not exists "pgcrypto";

create table if not exists public.comprobantes (
  id                 uuid primary key default gen_random_uuid(),
  short_code         text unique not null,
  cuit               text not null,            -- 1. CUIT
  numero_ca          text not null,            -- 2. Número de CA
  fecha_emision      date not null,            -- 3. Fecha de emisión
  tipo_comprobante   text not null,            -- 4. Tipo de comprobante
  numero_comprobante text not null,            -- 5. "00001 - 00000123"
  importe            numeric(15,2) not null,   -- 6. Importe
  documento_receptor text not null,            -- 7. DNI o CUIT receptor
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists comprobantes_created_idx on public.comprobantes (created_at desc);

-- Trigger updated_at + short_code inmutable
create or replace function public.comprobantes_before_update()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.short_code := old.short_code;  -- el código nunca cambia
  new.id := old.id;
  return new;
end $$;

drop trigger if exists trg_comprobantes_before_update on public.comprobantes;
create trigger trg_comprobantes_before_update
before update on public.comprobantes
for each row execute function public.comprobantes_before_update();

-- ---------------- Row Level Security ----------------
alter table public.comprobantes enable row level security;

drop policy if exists "select_authenticated" on public.comprobantes;
drop policy if exists "insert_authenticated" on public.comprobantes;
drop policy if exists "update_authenticated" on public.comprobantes;
drop policy if exists "delete_authenticated" on public.comprobantes;
drop policy if exists "select_public" on public.comprobantes;

-- Modo seguro (por defecto): el SELECT directo solo para autenticados.
-- El público consulta únicamente vía RPC get_comprobante_by_code.
create policy "select_authenticated" on public.comprobantes
  for select to authenticated using (true);

create policy "insert_authenticated" on public.comprobantes
  for insert to authenticated with check (true);

create policy "update_authenticated" on public.comprobantes
  for update to authenticated using (true) with check (true);

create policy "delete_authenticated" on public.comprobantes
  for delete to authenticated using (true);

-- RPC pública: devuelve solo el registro con el código exacto
create or replace function public.get_comprobante_by_code(p_code text)
returns setof public.comprobantes
language sql
security definer
set search_path = public
stable
as $$
  select * from public.comprobantes where short_code = p_code limit 1;
$$;

revoke all on function public.get_comprobante_by_code(text) from public;
grant execute on function public.get_comprobante_by_code(text) to anon, authenticated;

-- (Alternativa menos restrictiva, NO recomendada: lectura pública de toda la tabla)
-- create policy "select_public" on public.comprobantes for select to anon using (true);
