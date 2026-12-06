-- Run once in Supabase > SQL Editor
create extension if not exists vector;

-- gte-small embeddings have 384 dimensions
create table if not exists help_chunks (
  id bigserial primary key,
  title text not null unique,
  content text not null,
  embedding vector(384) not null,
  updated_at timestamptz not null default now()
);

create index if not exists help_chunks_embedding_idx
  on help_chunks using hnsw (embedding vector_cosine_ops);

-- Only the service key (used by n8n) can read or write. No public access.
alter table help_chunks enable row level security;

-- Top matches for a question vector, returned as one JSON object
create or replace function match_help_chunks(query_embedding vector(384), match_count int default 3)
returns jsonb
language sql stable
set search_path = public, extensions
as $$
  select jsonb_build_object('matches', coalesce(jsonb_agg(t), '[]'::jsonb))
  from (
    select title, content, round((1 - (embedding <=> query_embedding))::numeric, 4) as similarity
    from help_chunks
    order by embedding <=> query_embedding
    limit match_count
  ) t;
$$;

revoke execute on function match_help_chunks(vector, int) from public, anon, authenticated;
grant execute on function match_help_chunks(vector, int) to service_role;
