-- SCRATCH database only. Requires B1, B2, B3, hardening and all B4 migrations.
-- No real accounts or data. Stops on any failed assertion (PRD §§7.7, 8.2, 9.2).
begin;
create temp table b4_users(label text primary key, id uuid default gen_random_uuid());
insert into b4_users(label) values ('super'),('ops'),('content'),('lead'),('none');
grant select on b4_users to public;
insert into auth.users(id,email) select id,label||'@b4.invalid' from b4_users;
insert into public.user_roles(user_id,role) select id,(case label when 'super' then 'super_admin' when 'ops' then 'academy_admin' when 'content' then 'content_manager' else 'safeguarding_lead' end)::public.app_role from b4_users where label<>'none';
create function pg_temp.b4_as(label text, aal text default 'aal2', dbrole text default 'authenticated') returns void language plpgsql as $$
declare u uuid := (select id from b4_users where b4_users.label=b4_as.label);
begin
 perform set_config('request.jwt.claim.sub',coalesce(u::text,''),true);
 perform set_config('request.jwt.claims',json_build_object('sub',u,'aal',aal,'role',dbrole)::text,true);
 execute format('set local role %I',dbrole);
end $$;
create function pg_temp.b4_assert(ok boolean, label text) returns void language plpgsql as $$ begin if not coalesce(ok,false) then raise exception 'FAIL: %', label; end if; end $$;
create temp table b4_ids(kind text primary key,id uuid default gen_random_uuid());
insert into b4_ids(kind) values ('minor'),('adult'),('consent'); grant select on b4_ids to public;
-- Least privilege includes TRUNCATE and public RPC execution, not just RLS.
select pg_temp.b4_assert(not has_table_privilege('anon','public.media_assets','select'),'anon cannot query media');
select pg_temp.b4_assert(not has_table_privilege('anon','public.media_consents','select'),'anon cannot query consent');
select pg_temp.b4_assert(not has_table_privilege('authenticated','public.media_assets','truncate'),'no staff truncate');
select pg_temp.b4_assert(not has_table_privilege('authenticated','public.media_assets','delete'),'no direct hard delete');
select pg_temp.b4_assert(not has_function_privilege('anon','public.published_media(uuid,text,integer)','execute'),'public cannot bypass server');
select pg_temp.b4_assert(not has_function_privilege('authenticated','public.published_media(uuid,text,integer)','execute'),'staff cannot bypass server');
select pg_temp.b4_as('content');
insert into public.media_assets(id,storage_path,title,alt_text,width,height,is_minor,category)
 select id,id::text||'.webp','Private junior training','Practice',1,1,true,'gallery' from b4_ids where kind='minor';
insert into public.media_assets(id,storage_path,title,alt_text,width,height,is_minor)
 select id,id::text||'.webp','Adult training','Adult practice',1,1,false from b4_ids where kind='adult';
reset role;
-- Server-only upload attestation.
do $$ begin
 perform pg_temp.b4_as('content');
 begin update public.media_assets set upload_ready=true; raise exception 'FAIL: direct upload attestation'; exception when insufficient_privilege then null; end;
 begin update public.media_assets set is_minor=false where id=(select id from b4_ids where kind='minor'); raise exception 'FAIL: content can relabel minors'; exception when insufficient_privilege then null; end;
 begin update public.media_assets set safeguarding_approved=true where id=(select id from b4_ids where kind='minor'); raise exception 'FAIL: content clears minors'; exception when insufficient_privilege then null; end;
 reset role;
 perform pg_temp.b4_as('none','aal2','service_role');
 update public.media_assets set upload_ready=true;
 reset role;
end $$;
-- Every role at aal1 (and an unprivileged user at aal2) sees no media; no updates target rows.
do $$ declare r text; n int; begin
 foreach r in array array['super','ops','content','lead','none'] loop
 perform pg_temp.b4_as(r,'aal1'); select count(*) into n from public.media_assets; perform pg_temp.b4_assert(n=0,r||' aal1 read denied');
 update public.media_assets set title='Illicit change'; get diagnostics n=row_count; perform pg_temp.b4_assert(n=0,r||' aal1 write denied'); reset role;
 end loop;
 perform pg_temp.b4_as('none'); select count(*) into n from public.media_assets; perform pg_temp.b4_assert(n=0,'nonstaff read denied'); reset role;
 foreach r in array array['super','ops','content','lead'] loop
 perform pg_temp.b4_as(r); select count(*) into n from public.media_assets; perform pg_temp.b4_assert(n=2,r||' aal2 read allowed'); reset role;
 end loop;
end $$;
-- A minor is invisible even to the trusted publication RPC before valid consent/approval.
select pg_temp.b4_assert((select count(*)=0 from public.published_media((select id from b4_ids where kind='minor'))),'private minor excluded');
do $$ begin
 perform pg_temp.b4_as('lead');
 begin update public.media_assets set safeguarding_approved=true where is_minor; raise exception 'FAIL: approval without consent'; exception when raise_exception then if sqlerrm='FAIL: approval without consent' then raise; end if; end;
 reset role;
end $$;
select pg_temp.b4_as('lead');
insert into public.media_consents(id,media_id,document_path,guardian_name,relationship,signed_on,expires_on,photo_scope)
 select c.id,m.id,c.id::text||'.pdf','Guardian','Parent',current_date-1,current_date+30,true from b4_ids c,b4_ids m where c.kind='consent' and m.kind='minor';
reset role;
select pg_temp.b4_as('none','aal2','service_role'); update public.media_consents set document_ready=true; reset role;
select pg_temp.b4_as('lead'); update public.media_consents set verified_by=(select id from b4_users where label='lead'),verified_at=now();
update public.media_assets set safeguarding_approved=true where is_minor;
select pg_temp.b4_assert((select approved_by=(select id from b4_users where label='lead') and approved_at is not null and consent_status='verified' from public.media_assets where is_minor),'server-stamped approval');
update public.media_assets set status='published' where is_minor;
reset role;
select pg_temp.b4_assert((select count(*)=1 from public.published_media((select id from b4_ids where kind='minor'))),'approved consented minor visible');
-- Public DTO never contains guardian/document/private path data.
select pg_temp.b4_assert(not (select to_jsonb(p) ?| array['storage_path','guardian_name','document_path','approved_by','is_minor','consent_id'] from public.published_media((select id from b4_ids where kind='minor')) p),'public projection is safe');
-- Academy admin cannot approve; content manager cannot publish minors even with clearance.
do $$ begin
 perform pg_temp.b4_as('ops');
 begin update public.media_assets set safeguarding_approved=false where is_minor; raise exception 'FAIL: ops clears minors'; exception when insufficient_privilege then null; end;
 reset role;
 perform pg_temp.b4_as('content');
 begin update public.media_assets set status='published' where is_minor; raise exception 'FAIL: content publishes minors'; exception when raise_exception then if sqlerrm='FAIL: content publishes minors' then raise; end if; end;
 perform pg_temp.b4_assert((select count(*)=0 from public.media_consents),'content cannot read consent');
 reset role;
end $$;
-- Adults can be verified and published by content staff; descriptive edits revoke minor clearance.
select pg_temp.b4_as('content'); update public.media_assets set consent_status='verified',status='published' where not is_minor;
update public.media_assets set alt_text='Revised safe description' where is_minor;
reset role;
select pg_temp.b4_assert((select status='draft' and not safeguarding_approved and consent_status='pending' from public.media_assets where is_minor),'minor edits revoke clearance');
select pg_temp.b4_assert((select count(*)=0 from public.published_media((select id from b4_ids where kind='minor'))),'edited minor no longer public');
select pg_temp.b4_as('lead'); update public.media_assets set safeguarding_approved=true where is_minor; update public.media_assets set status='published' where is_minor; reset role;
-- Expiry is checked on every public read, even if persisted status says published.
update public.media_consents set expires_on=current_date where media_id=(select id from b4_ids where kind='minor');
select pg_temp.b4_assert((select count(*)=0 from public.published_media((select id from b4_ids where kind='minor'))),'expired consent excluded');
-- Re-review changed terms; withdraw unpublishes synchronously.
select pg_temp.b4_as('lead'); update public.media_consents set expires_on=current_date+30;
update public.media_consents set verified_by=(select id from b4_users where label='lead'),verified_at=now();
update public.media_assets set safeguarding_approved=true where is_minor; update public.media_assets set status='published' where is_minor;
update public.media_consents set withdrawn_at=now(); reset role;
select pg_temp.b4_assert((select status='draft' and not safeguarding_approved from public.media_assets where is_minor),'withdrawal immediately unpublishes');
select pg_temp.b4_assert((select count(*)=0 from public.published_media((select id from b4_ids where kind='minor'))),'withdrawn media excluded');
-- A replacement PDF immediately invalidates the prior revision and its approval.
select pg_temp.b4_as('lead');
update public.media_consents set document_path=id::text||'/00000000-0000-4000-8000-000000000099.pdf', withdrawn_at=null;
select pg_temp.b4_assert((select not document_ready and verified_by is null and verified_at is null from public.media_consents),'replacement requires document and verification');
reset role;
select pg_temp.b4_as('none','aal2','service_role');
select pg_temp.b4_assert((select count(*)=0 from public.finalize_media_consent((select id from b4_ids where kind='consent'),'wrong.pdf',(select id from b4_users where label='lead'))),'stale revision cannot finalize');
select pg_temp.b4_assert((select count(*)=1 from public.finalize_media_consent((select id from b4_ids where kind='consent'),(select document_path from public.media_consents),(select id from b4_users where label='lead'))),'matching revision finalizes');
reset role;
select pg_temp.b4_assert(not has_function_privilege('authenticated','public.finalize_media_consent(uuid,text,uuid)','execute'),'only server confirms consent files');
-- Audit records exist and contain no guardian name or minor descriptive text.
select pg_temp.b4_assert((select count(*)>0 from public.audit_log where table_name='media_assets' and field='created'),'create audited');
select pg_temp.b4_assert((select count(*)>0 from public.audit_log where table_name='media_assets' and field='safeguarding_approved' and is_safeguarding),'clearance audited as restricted');
select pg_temp.b4_assert(not exists(select 1 from public.audit_log where table_name in ('media_assets','media_consents') and (old_value='Guardian' or new_value='Guardian' or new_value='Revised safe description')),'private audit values redacted');
-- Private Storage: permitted reads only; no staff can upload raw images or metadata directly.
insert into storage.objects(bucket_id,name) select 'media-originals',storage_path from public.media_assets;
insert into storage.objects(bucket_id,name) select 'consent-documents',document_path from public.media_consents;
do $$ declare n int; begin
 perform pg_temp.b4_as('content'); select count(*) into n from storage.objects; perform pg_temp.b4_assert(n=0,'staff cannot sign or read objects directly');
 begin insert into storage.objects(bucket_id,name) values('media-originals','raw-exif.webp'); raise exception 'FAIL: direct raw Storage upload'; exception when insufficient_privilege then null; end;
 reset role;
 perform pg_temp.b4_as('lead'); select count(*) into n from storage.objects; perform pg_temp.b4_assert(n=0,'lead uses checked server previews only'); reset role;
 perform pg_temp.b4_as('lead','aal1'); select count(*) into n from storage.objects; perform pg_temp.b4_assert(n=0,'aal1 Storage read denied'); reset role;
 perform pg_temp.b4_as(null,'aal1','anon'); select count(*) into n from storage.objects; perform pg_temp.b4_assert(n=0,'public Storage read denied'); reset role;
end $$;
rollback;
\echo 'PASS: B4 MFA, role, consent, publication, Storage and audit assertions'
