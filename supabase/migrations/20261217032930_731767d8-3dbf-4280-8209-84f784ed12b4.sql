create table public.media_assets (
 id uuid primary key default gen_random_uuid(), reference text generated always as ('MGA-MED-' || id::text) stored,
 storage_path text not null unique, title text not null, alt_text text not null, caption text not null default '',
 credit text not null default '', source text not null default 'academy', license_ref text not null default '',
 focal_x numeric not null default 50, focal_y numeric not null default 50, width integer not null, height integer not null,
 tags text[] not null default '{}', category text not null default 'general',
 consent_status text not null default 'pending', is_minor boolean not null default true,
 safeguarding_approved boolean not null default false, approved_by uuid, approved_at timestamptz,
 status text not null default 'draft', upload_ready boolean not null default false,
 created_by uuid not null default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
revoke all on public.media_assets from anon, authenticated;
grant select, insert, update on public.media_assets to authenticated;
grant all on public.media_assets to service_role;
alter table public.media_assets enable row level security;
create function private.can_manage_media() returns boolean language sql stable security definer set search_path=public,private as $$
 select private.has_role(auth.uid(),'super_admin') or private.has_role(auth.uid(),'academy_admin') or private.has_role(auth.uid(),'content_manager') or private.has_role(auth.uid(),'safeguarding_lead')
$$;
create function private.can_clear_media() returns boolean language sql stable security definer set search_path=public,private as $$
 select private.has_role(auth.uid(),'super_admin') or private.has_role(auth.uid(),'safeguarding_lead')
$$;
revoke all on function private.can_manage_media(), private.can_clear_media() from public, anon;
grant execute on function private.can_manage_media(), private.can_clear_media() to authenticated, service_role;
create policy media_staff_read on public.media_assets for select to authenticated using (private.can_manage_media());
create policy media_staff_create on public.media_assets for insert to authenticated with check (private.can_manage_media() and created_by=auth.uid());
create policy media_staff_edit on public.media_assets for update to authenticated using (private.can_manage_media()) with check (private.can_manage_media());
create index media_assets_status_created_idx on public.media_assets(status,created_at desc,id);
create index media_assets_category_idx on public.media_assets(category);
create index media_assets_tags_idx on public.media_assets using gin(tags);
create table public.media_consents (
 id uuid primary key default gen_random_uuid(), reference text generated always as ('MGA-CNS-' || id::text) stored,
 media_id uuid not null unique references public.media_assets(id), document_path text not null unique,
 guardian_name text not null, relationship text not null, signed_on date not null, expires_on date not null,
 photo_scope boolean not null default false, withdrawn_at timestamptz, document_ready boolean not null default false,
 verified_by uuid, verified_at timestamptz, created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
revoke all on public.media_consents from anon, authenticated;
grant select, insert, update on public.media_consents to authenticated;
grant all on public.media_consents to service_role;
alter table public.media_consents enable row level security;
create policy consent_leads_read on public.media_consents for select to authenticated using(private.can_clear_media());
create policy consent_leads_create on public.media_consents for insert to authenticated with check(private.can_clear_media() and created_by=auth.uid());
create policy consent_leads_edit on public.media_consents for update to authenticated using(private.can_clear_media()) with check(private.can_clear_media());
create index media_consents_expiry_idx on public.media_consents(expires_on) where withdrawn_at is null;
create function private.media_has_consent(_id uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.media_consents c where c.media_id=_id and c.document_ready and c.photo_scope and c.verified_by is not null and c.verified_at is not null and c.withdrawn_at is null and c.signed_on<=current_date and c.expires_on>current_date)
$$;
revoke all on function private.media_has_consent(uuid) from public,anon;
grant execute on function private.media_has_consent(uuid) to authenticated,service_role;
create function private.validate_media_asset() returns trigger language plpgsql set search_path=public,private as $$
declare lead boolean := private.can_clear_media(); elevated boolean := coalesce(auth.role(),'')='service_role';
begin
 if char_length(trim(new.title)) not between 1 and 160 or char_length(trim(new.alt_text)) not between 1 and 500 or char_length(new.caption)>1000 or char_length(new.credit)>300 or char_length(new.license_ref)>500 then raise exception 'invalid_media_text'; end if;
 if new.source not in ('academy','licensed','placeholder') or new.consent_status not in ('verified','pending','placeholder') or new.status not in ('draft','published','archived') or new.category not in ('general','gallery','events','impact','programs','news','team','equipment') then raise exception 'invalid_media_state'; end if;
 if new.focal_x<0 or new.focal_x>100 or new.focal_y<0 or new.focal_y>100 or new.width not between 1 and 3000 or new.height not between 1 and 3000 or cardinality(new.tags)>20 or exists(select 1 from unnest(new.tags) t where char_length(t) not between 1 and 50) then raise exception 'invalid_media_dimensions_or_tags'; end if;
 if new.storage_path<>new.id::text||'.webp' then raise exception 'invalid_media_path'; end if;
 if new.source='licensed' and (trim(new.credit)='' or trim(new.license_ref)='') then raise exception 'licence_required'; end if;
 if new.source='placeholder' and new.consent_status<>'placeholder' then raise exception 'placeholder_status_required'; end if;
 if tg_op='INSERT' then
   if new.status<>'draft' or new.safeguarding_approved or new.approved_by is not null or new.approved_at is not null or new.upload_ready then raise exception 'media_must_start_private'; end if;
   if new.is_minor and new.consent_status='verified' then raise exception 'minor_consent_requires_review'; end if;
 else
   if new.id<>old.id or new.storage_path<>old.storage_path or new.created_by<>old.created_by or new.created_at<>old.created_at or new.width<>old.width or new.height<>old.height then raise exception 'media_identity_immutable'; end if;
   if new.upload_ready is distinct from old.upload_ready and not elevated then raise exception 'server_upload_only' using errcode='42501'; end if;
   if old.is_minor and not new.is_minor and not lead then raise exception 'minor_flag_restricted' using errcode='42501'; end if;
   if (new.safeguarding_approved is distinct from old.safeguarding_approved or new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at or ((old.is_minor or new.is_minor) and new.consent_status is distinct from old.consent_status)) and not lead then raise exception 'safeguarding_clearance_restricted' using errcode='42501'; end if;
   if (new.title,new.alt_text,new.caption,new.credit,new.source,new.license_ref,new.is_minor,new.focal_x,new.focal_y,new.tags,new.category) is distinct from (old.title,old.alt_text,old.caption,old.credit,old.source,old.license_ref,old.is_minor,old.focal_x,old.focal_y,old.tags,old.category) then
     new.safeguarding_approved:=false; new.approved_by:=null; new.approved_at:=null;
     if old.is_minor or new.is_minor then new.consent_status:='pending'; new.status:='draft'; end if;
   end if;
   if new.safeguarding_approved and (not old.safeguarding_approved) then
     if not lead or not private.media_has_consent(new.id) then raise exception 'valid_consent_and_lead_required'; end if;
     new.approved_by:=auth.uid(); new.approved_at:=now(); new.consent_status:='verified';
   elsif not new.safeguarding_approved then new.approved_by:=null; new.approved_at:=null;
   elsif new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at then raise exception 'approval_stamp_immutable'; end if;
 end if;
 if new.status='published' then
   if not new.upload_ready or new.consent_status<>'verified' or new.source='placeholder' then raise exception 'media_not_ready_to_publish'; end if;
   if new.category in ('gallery','events','impact','news') and new.source<>'academy' then raise exception 'authentic_academy_media_required'; end if;
   if new.is_minor and (not new.safeguarding_approved or new.approved_by is null or new.approved_at is null or not private.media_has_consent(new.id)) then raise exception 'minor_publication_blocked'; end if;
   if new.is_minor and private.has_role(auth.uid(),'content_manager') and not (private.has_role(auth.uid(),'academy_admin') or lead) then raise exception 'content_manager_cannot_publish_minors'; end if;
 end if;
 return new;
end $$;
create trigger media_validate before insert or update on public.media_assets for each row execute function private.validate_media_asset();
create trigger media_touch before update on public.media_assets for each row execute function public.touch_updated_at();
create function private.validate_media_consent() returns trigger language plpgsql set search_path=public,private as $$
begin
 if new.document_path<>new.id::text||'.pdf' or char_length(trim(new.guardian_name)) not between 1 and 160 or char_length(trim(new.relationship)) not between 1 and 80 or new.signed_on>current_date or new.expires_on<=new.signed_on then raise exception 'invalid_consent'; end if;
 if tg_op='INSERT' then
   if new.document_ready or new.verified_by is not null or new.verified_at is not null then raise exception 'consent_requires_document_upload'; end if;
 else
   if new.id<>old.id or new.media_id<>old.media_id or new.document_path<>old.document_path or new.created_by<>old.created_by or new.created_at<>old.created_at then raise exception 'consent_identity_immutable'; end if;
   if new.document_ready is distinct from old.document_ready and coalesce(auth.role(),'')<>'service_role' then raise exception 'server_document_only' using errcode='42501'; end if;
   if new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at then
     if not private.can_clear_media() or not new.document_ready then raise exception 'lead_verification_required'; end if;
     new.verified_by:=auth.uid(); new.verified_at:=now();
   end if;
 end if;
 return new;
end $$;
create trigger consent_validate before insert or update on public.media_consents for each row execute function private.validate_media_consent();
create trigger consent_touch before update on public.media_consents for each row execute function public.touch_updated_at();
create function private.invalidate_media_consent() returns trigger language plpgsql security definer set search_path=public as $$
begin
 update public.media_assets set status='draft',safeguarding_approved=false,approved_by=null,approved_at=null,consent_status='pending' where id=new.media_id and is_minor;
 return new;
end $$;
create trigger consent_invalidates_media after update on public.media_consents for each row execute function private.invalidate_media_consent();
alter table public.audit_log drop constraint audit_log_field_check;
alter table public.audit_log add constraint audit_log_field_check check(field in ('status','owner_id','internal_notes','created','title','alt_text','caption','credit','source','license_ref','focal_x','focal_y','tags','category','consent_status','is_minor','safeguarding_approved','approved_by','approved_at','upload_ready','photo_scope','signed_on','expires_on','withdrawn_at','document_ready','verified_by','verified_at','guardian_name','relationship'));
create or replace function private.write_audit() returns trigger language plpgsql security definer set search_path=public as $$
declare col text; o text; n text; restricted boolean;
begin
 restricted := (tg_table_name='contact_message' and (to_jsonb(new)->>'topic')='safeguarding') or tg_table_name='media_consents' or (tg_table_name='media_assets' and ((to_jsonb(new)->>'is_minor')::boolean or coalesce((to_jsonb(old)->>'is_minor')::boolean,false)));
 if tg_op='INSERT' then
 insert into public.audit_log(actor_id,table_name,reference,is_safeguarding,field,new_value) values(auth.uid(),tg_table_name,new.reference,restricted,'created','created');
 else
 foreach col in array tg_argv loop
 o:=to_jsonb(old)->>col; n:=to_jsonb(new)->>col;
 if o is distinct from n then
 insert into public.audit_log(actor_id,table_name,reference,is_safeguarding,field,old_value,new_value) values(auth.uid(),tg_table_name,new.reference,restricted,col,
 case when col='internal_notes' or tg_table_name='media_consents' or (restricted and col in ('title','alt_text','caption','credit','license_ref','tags')) then null else o end,
 case when col='internal_notes' then '(notes edited)' when tg_table_name='media_consents' or (restricted and col in ('title','alt_text','caption','credit','license_ref','tags')) then '(changed)' else n end);
 end if;
 end loop;
 end if;
 return new;
end $$;
create trigger media_audit after insert or update on public.media_assets for each row execute function private.write_audit('title','alt_text','caption','credit','source','license_ref','focal_x','focal_y','tags','category','consent_status','is_minor','safeguarding_approved','approved_by','approved_at','status','upload_ready');
create trigger consent_audit after insert or update on public.media_consents for each row execute function private.write_audit('guardian_name','relationship','photo_scope','signed_on','expires_on','withdrawn_at','document_ready','verified_by','verified_at');
create policy media_private_staff_files on storage.objects for select to authenticated using(bucket_id='media-originals' and private.can_manage_media() and exists(select 1 from public.media_assets m where m.storage_path=name and m.upload_ready));
create policy consent_private_lead_files on storage.objects for select to authenticated using(bucket_id='consent-documents' and private.can_clear_media() and exists(select 1 from public.media_consents c where c.document_path=name and c.document_ready));
create function public.published_media(_id uuid default null, _category text default null, _offset integer default 0) returns table(id uuid, title text, alt_text text, caption text, credit text, source text, focal_x numeric, focal_y numeric, width integer, height integer, category text) language sql stable security definer set search_path=public,private as $$
 select m.id,m.title,m.alt_text,m.caption,m.credit,m.source,m.focal_x,m.focal_y,m.width,m.height,m.category from public.media_assets m
 where (_id is null or m.id=_id) and (_category is null or m.category=_category)
 and m.status='published' and m.upload_ready and m.consent_status='verified' and m.source<>'placeholder'
 and (m.category not in ('gallery','events','impact','news') or m.source='academy')
 and (not m.is_minor or (m.safeguarding_approved and m.approved_by is not null and m.approved_at is not null and private.media_has_consent(m.id)))
 order by m.created_at desc,m.id limit 25 offset least(greatest(coalesce(_offset,0),0),10000)
$$;
revoke all on function public.published_media(uuid,text,integer) from public;
grant execute on function public.published_media(uuid,text,integer) to anon,authenticated,service_role;
revoke all on function private.validate_media_asset(),private.validate_media_consent(),private.invalidate_media_consent() from public,anon,authenticated;
revoke all on function private.write_audit() from public,anon,authenticated;
