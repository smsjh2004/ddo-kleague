-- The referee's name in a diary, 2026-12-28. Run once in the Supabase SQL
-- Editor before the build that has the field goes out. Safe to run again.
alter table diary_logs add column if not exists referee_name text
  check (char_length(referee_name) <= 20);

-- Lets the API see the new column right away.
notify pgrst, 'reload schema';
