-- Run this once in Supabase Dashboard > SQL Editor to enable staff notes.
alter table public.orders
add column if not exists staff_note text;
