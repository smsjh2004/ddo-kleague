# Supabase migrations

The SQL files here are run by hand in the Supabase SQL Editor; nothing applies
them automatically and the project keeps no record of which ran. This file is
that record. When you run one, tick it here in the same commit.

Order is the order the files entered the repository. A new database runs
`schema.sql` first, then every migration top to bottom.

| # | File | Added | Applied to the live project |
|---|------|-------|-----------------------------|
| 0 | `schema.sql` | 2026-07-13 | unknown |
| 1 | `migration_auth.sql` | 2026-07-13 | unknown |
| 2 | `migration_avatar.sql` | 2026-07-13 | unknown |
| 3 | `migration_single_team.sql` | 2026-07-13 | unknown |
| 4 | `migration_goods.sql` | 2026-07-13 | unknown |
| 5 | `migration_expense_goods_link.sql` | 2026-07-13 | unknown |
| 6 | `migration_friends.sql` | 2026-07-13 | unknown |
| 7 | `migration_companion_friend.sql` | 2026-07-13 | unknown |
| 8 | `migration_companion_friends_multi.sql` | 2026-07-13 | unknown |
| 9 | ~~`migration_schedule_table.sql`~~ | 2026-07-13 | never; file removed 2026-12-23 (the schedule ships inside the app) |
| 10 | `migration_expense_category_etc.sql` | 2026-08-05 | unknown |
| 11 | `migration_friend_rls.sql` | 2026-12-01 | yes (2026-12-01) |
| 12 | `migration_photo_storage.sql` | 2026-12-01 | yes (2026-12-01) |
| 13 | `migration_characters.sql` | 2026-12-08 | no |
| 14 | `migration_security_fixes.sql` | 2026-12-20 | yes (2026-12-20, rerun with the sign-up date fix) |
| 15 | `migration_report_block.sql` | 2026-12-20 | yes (2026-12-20) |
| 16 | `migration_departed_friends.sql` | 2026-12-26 | yes (2026-12-26) |
| 17 | `migration_referee_name.sql` | 2026-12-28 | yes (2026-12-28) |

The files added on 2026-07-13 arrived in one commit, so their order within
that day is a best guess from what each depends on; check before replaying
them on a fresh database.

"unknown" means the app works against the live project, so these were most
likely applied, but nobody wrote it down. Confirm each in the SQL Editor (the
tables, columns and policies it creates exist) and replace "unknown" with the
date you checked.

## Before the next migration

- Name it `migration_<what>.sql` and add a row here.
- Make it safe to run twice (`if not exists`, `drop policy if exists`), since
  there is no tracking table to stop a second run.
- Moving to the Supabase CLI (`supabase migration new`, `supabase db push`)
  would replace this file with real tracking; it needs the project linked
  with `supabase link` on your machine.
