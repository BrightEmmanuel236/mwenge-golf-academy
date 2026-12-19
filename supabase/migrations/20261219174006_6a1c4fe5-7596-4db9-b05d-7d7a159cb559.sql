create function public.finalize_media_consent(_id uuid,_path text,_actor uuid) returns setof public.media_consents language plpgsql set search_path=public as $$
begin
 if not exists(select 1 from public.user_roles where user_id=_actor and role in ('super_admin','safeguarding_lead')) then raise exception 'safeguarding_uploader_required' using errcode='42501'; end if;
 perform set_config('request.jwt.claim.sub',_actor::text,true);
 perform set_config('request.jwt.claims',(auth.jwt()||jsonb_build_object('sub',_actor))::text,true);
 return query update public.media_consents set document_ready=true where id=_id and document_path=_path and not document_ready returning *;
end $$;
revoke all on function public.finalize_media_consent(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.finalize_media_consent(uuid,text,uuid) to service_role;