-- Translation memory + glossary for /api/translate-project.
-- Run once in the Supabase SQL Editor. Both tables are only reachable with the service role key
-- (RLS on, no policies), which the Vercel function uses server-side.

-- One row per (source sentence, source language, target language). Reused by every project and
-- residence: a sentence translated once is never sent to the model again.
create table if not exists public.translation_memory (
  source_hash     text        not null,               -- sha1 of the trimmed source sentence
  source_lang     text        not null,               -- vi | ja | en | ko | zh
  target_lang     text        not null,
  source_text     text        not null,
  translated_text text        not null,
  origin          text        not null default 'machine',  -- machine | import | human (human wins)
  model           text,
  updated_at      timestamptz not null default now(),
  primary key (source_hash, source_lang, target_lang)
);
create index if not exists translation_memory_pair on public.translation_memory (source_lang, target_lang, updated_at desc);
alter table public.translation_memory enable row level security;

-- Fixed translations for names and terms (building names, 帖, LDK, directions…), sent to the model
-- whenever the term appears so every page uses the same wording.
create table if not exists public.translation_glossary (
  term        text        not null,
  source_lang text        not null default 'ja',
  target_lang text        not null,
  translation text        not null,
  note        text,
  updated_at  timestamptz not null default now(),
  primary key (term, source_lang, target_lang)
);
alter table public.translation_glossary enable row level security;

-- A few starting terms (edit or add rows any time).
insert into public.translation_glossary (term, source_lang, target_lang, translation) values
  ('帖', 'ja', 'vi', 'jō (≈1,62 m²)'), ('帖', 'ja', 'en', 'jō (≈1.62 m²)'), ('帖', 'ja', 'ko', '조(≈1.62㎡)'), ('帖', 'ja', 'zh', '帖（约1.62㎡）'),
  ('畳', 'ja', 'vi', 'jō (≈1,62 m²)'), ('畳', 'ja', 'en', 'jō (≈1.62 m²)'), ('畳', 'ja', 'ko', '조(≈1.62㎡)'), ('畳', 'ja', 'zh', '叠（约1.62㎡）'),
  ('税込', 'ja', 'vi', 'đã gồm thuế'), ('税込', 'ja', 'en', 'tax included'), ('税込', 'ja', 'ko', '세금 포함'), ('税込', 'ja', 'zh', '含税'),
  ('所有権', 'ja', 'vi', 'Sở hữu vĩnh viễn'), ('所有権', 'ja', 'en', 'Freehold'), ('所有権', 'ja', 'ko', '소유권'), ('所有権', 'ja', 'zh', '所有权')
on conflict do nothing;
