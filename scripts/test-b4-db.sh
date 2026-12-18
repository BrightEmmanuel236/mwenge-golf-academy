#!/usr/bin/env bash
# Disposable local PostgreSQL only. Never takes a production URL or writes real accounts.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d /tmp/mwenge-b4-sql.XXXXXX)"
cleanup() { runuser -u nobody -- pg_ctl -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
mkdir "$WORK/socket"; chown -R nobody:nogroup "$WORK"
runuser -u nobody -- initdb -D "$WORK/data" -A trust -U b4tester > "$WORK/init.log"
runuser -u nobody -- pg_ctl -D "$WORK/data" -l "$WORK/server.log" -o "-k $WORK/socket -p 55434 -h ''" start
# A local Unix socket is the only connection; no inherited external PG URL can be used.
PSQL=(psql -X -v ON_ERROR_STOP=1 -h "$WORK/socket" -p 55434 -U b4tester -d postgres)
"${PSQL[@]}" -f "$ROOT/supabase/tests/supabase-shim.sql" > "$WORK/bootstrap.log"
"${PSQL[@]}" -c "create function auth.role() returns text language sql stable as \$\$ select coalesce(auth.jwt()->>'role',current_user::text) \$\$; create schema storage; create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security; grant usage on schema storage to anon,authenticated,service_role; grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;" >> "$WORK/bootstrap.log"
"${PSQL[@]}" -f "$ROOT/supabase/drafts/b1_public_forms.sql" >> "$WORK/bootstrap.log"
"${PSQL[@]}" -f "$ROOT/supabase/drafts/b2_email_and_safeguarding.sql" >> "$WORK/bootstrap.log"
"${PSQL[@]}" -f "$ROOT/supabase/migrations/20261106121130_f4c3180f-5931-4587-b0e1-e2920900cf00.sql" >> "$WORK/bootstrap.log"
"${PSQL[@]}" -f "$ROOT/supabase/drafts/b3_hardening.sql" >> "$WORK/bootstrap.log"
for sql in "$ROOT"/supabase/migrations/202612*.sql; do "${PSQL[@]}" -f "$sql" >> "$WORK/bootstrap.log"; done
"${PSQL[@]}" -f "$ROOT/supabase/tests/b4_access.test.sql"
