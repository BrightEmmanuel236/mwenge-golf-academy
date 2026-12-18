drop policy media_private_staff_files on storage.objects;
drop policy consent_private_lead_files on storage.objects;
create policy b4_no_direct_objects on storage.objects as restrictive for all to anon,authenticated using(bucket_id not in ('media-originals','consent-documents')) with check(bucket_id not in ('media-originals','consent-documents'));
create or replace function private.write_audit() returns trigger language plpgsql security definer set search_path=public as $$
declare col text; o text; n text; restricted boolean; actor uuid;
begin
 actor:=auth.uid();
 if actor is null and tg_table_name in ('media_assets','media_consents') then actor:=(to_jsonb(new)->>'created_by')::uuid; end if;
 restricted := (tg_table_name='contact_message' and (to_jsonb(new)->>'topic')='safeguarding') or tg_table_name='media_consents' or (tg_table_name='media_assets' and ((to_jsonb(new)->>'is_minor')::boolean or coalesce((to_jsonb(old)->>'is_minor')::boolean,false)));
 if tg_op='INSERT' then
 insert into public.audit_log(actor_id,table_name,reference,is_safeguarding,field,new_value) values(actor,tg_table_name,new.reference,restricted,'created','created');
 else
 foreach col in array tg_argv loop
 o:=to_jsonb(old)->>col; n:=to_jsonb(new)->>col;
 if o is distinct from n then
 insert into public.audit_log(actor_id,table_name,reference,is_safeguarding,field,old_value,new_value) values(actor,tg_table_name,new.reference,restricted,col,
 case when col='internal_notes' or tg_table_name='media_consents' or (restricted and col in ('title','alt_text','caption','credit','license_ref','tags')) then null else o end,
 case when col='internal_notes' then '(notes edited)' when tg_table_name='media_consents' or (restricted and col in ('title','alt_text','caption','credit','license_ref','tags')) then '(changed)' else n end);
 end if;
 end loop;
 end if;
 return new;
end $$;