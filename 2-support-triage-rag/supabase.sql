-- Run once in Supabase > SQL Editor
create extension if not exists vector;

create table if not exists help_chunks (
  id bigserial primary key,
  title text not null,
  content text not null,
  embedding vector(768) not null
);
