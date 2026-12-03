-- Notre QG : à coller dans Supabase (même projet que la collection) : SQL Editor → New query → Run
-- Seuls Alex et Léna peuvent lire et modifier les données.

create or replace function public.qg_allowed() returns boolean
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in ('alex.zante22@gmail.com', 'liberatore.lena@gmail.com')
$$;

-- Tâches
create table if not exists public.qg_tasks (
  id uuid primary key default gen_random_uuid(),
  t text not null check (char_length(t) between 1 and 200),
  who text not null check (who in ('alex','lena','both')),
  cat text not null default 'prio',
  due date,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.qg_tasks enable row level security;
drop policy if exists "qg tasks" on public.qg_tasks;
create policy "qg tasks" on public.qg_tasks for all to authenticated using (public.qg_allowed()) with check (public.qg_allowed());
grant select, insert, update, delete on public.qg_tasks to authenticated;

-- Mot du jour (une seule ligne)
create table if not exists public.qg_note (
  id int primary key default 1 check (id = 1),
  text text not null default '' check (char_length(text) <= 280),
  who text check (who in ('alex','lena')),
  updated_at timestamptz not null default now()
);
alter table public.qg_note enable row level security;
drop policy if exists "qg note" on public.qg_note;
create policy "qg note" on public.qg_note for all to authenticated using (public.qg_allowed()) with check (public.qg_allowed());
grant select, insert, update on public.qg_note to authenticated;
insert into public.qg_note (id, text) values (1, '') on conflict do nothing;

-- Mises à jour en direct
do $$ begin
  begin alter publication supabase_realtime add table public.qg_tasks; exception when others then null; end;
  begin alter publication supabase_realtime add table public.qg_note; exception when others then null; end;
end $$;

-- Tâches reprises de la to-do Claude (3 décembre 2026)
insert into public.qg_tasks (t, who, cat, due, created_at)
select * from (values
  ('Publier le site internet MDC by Nelly', 'alex', 'prio', null::date, now() - interval '10 min'),
  ('Publier le site web Zantedev', 'alex', 'prio', date '2026-12-31', now() - interval '9 min'),
  ('Avoir le code', 'both', 'permis', null, now() - interval '8 min'),
  ('Récupérer les fichiers perso du PC cassé', 'alex', 'tech', null, now() - interval '7 min'),
  ('Mettre à jour LinkedIn : ajouter ZANTE et une nouvelle section « À propos »', 'alex', 'rapide', null, now() - interval '6 min'),
  ('Progresser dans l''application géographique', 'alex', 'projet', null, now() - interval '5 min'),
  ('Finir GTA 5 à 100 %', 'alex', 'loisir', null, now() - interval '4 min'),
  ('Trier les cartes Pokémon', 'alex', 'loisir', null, now() - interval '3 min'),
  ('Faire une prise de sang pour expliquer la prise de poids', 'lena', 'rdv', null, now() - interval '2 min')
) v(t, who, cat, due, created_at)
where not exists (select 1 from public.qg_tasks);
