-- Website reviews, star ratings, and visitor improvement suggestions.
-- Accessed exclusively via server routes so private suggestions and network hashes stay protected.

create table if not exists public.website_reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null default 'Pengunjung Anonim',
  is_anonymous boolean not null default true,
  visitor_role text not null default 'Mahasiswa'
    check (visitor_role in ('Mahasiswa', 'Dosen', 'Umum')),
  rating smallint not null
    check (rating between 1 and 5),
  feedback_type text not null default 'ulasan'
    check (feedback_type in ('ulasan', 'saran')),
  category text not null default 'tampilan'
    check (category in ('katalog', 'flipbook', 'chatbot', 'tampilan', 'layanan')),
  comment text not null
    check (char_length(comment) between 10 and 800),
  is_public boolean not null default false,
  status text not null default 'baru'
    check (status in ('baru', 'ditinjau', 'selesai')),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists website_reviews_created_at_idx
  on public.website_reviews (created_at desc);

create index if not exists website_reviews_public_idx
  on public.website_reviews (is_public, created_at desc);

create index if not exists website_reviews_status_idx
  on public.website_reviews (status, created_at desc);

alter table public.website_reviews enable row level security;

revoke all on public.website_reviews from anon, authenticated;
grant all on public.website_reviews to service_role;
