create or replace function private.validate_media_consent() returns trigger language plpgsql set search_path=public,private as $$
begin
 if not (new.document_path=new.id::text||'.pdf' or new.document_path ~ ('^'||new.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$')) or char_length(trim(new.guardian_name)) not between 1 and 160 or char_length(trim(new.relationship)) not between 1 and 80 or new.signed_on>current_date or new.expires_on<=new.signed_on then raise exception 'invalid_consent'; end if;
 if tg_op='INSERT' then
   if new.document_ready or new.verified_by is not null or new.verified_at is not null then raise exception 'consent_requires_document_upload'; end if;
 else
   if new.id<>old.id or new.media_id<>old.media_id or new.created_by<>old.created_by or new.created_at<>old.created_at then raise exception 'consent_identity_immutable'; end if;
   if new.document_ready is distinct from old.document_ready and coalesce(auth.role(),'')<>'service_role' then raise exception 'server_document_only' using errcode='42501'; end if;
   if new.document_path is distinct from old.document_path then
     if not private.can_clear_media() then raise exception 'lead_document_replacement_required'; end if;
     new.document_ready:=false; new.verified_by:=null; new.verified_at:=null;
   elsif (new.guardian_name,new.relationship,new.signed_on,new.expires_on,new.photo_scope,new.withdrawn_at) is distinct from (old.guardian_name,old.relationship,old.signed_on,old.expires_on,old.photo_scope,old.withdrawn_at) then
     new.verified_by:=null; new.verified_at:=null;
   elsif new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at then
     if not private.can_clear_media() or not new.document_ready or new.withdrawn_at is not null then raise exception 'lead_verification_required'; end if;
     new.verified_by:=auth.uid(); new.verified_at:=now();
   end if;
 end if;
 return new;
end $$;