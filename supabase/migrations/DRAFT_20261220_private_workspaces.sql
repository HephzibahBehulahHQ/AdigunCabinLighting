-- Additive CabinLighting-only private workspaces. ROOT reviews/applies centrally.
-- Prerequisites: auth.users and adiguncabinlighting_private.has_verified_session().
do $$begin if exists(select 1 from pg_namespace where nspname='adiguncabinlighting') then raise exception 'Cabin workspace namespace already exists; inspect before migration';end if;end$$;
create or replace function adiguncabinlighting_private.has_verified_session() returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and (select auth.jwt())->>'is_anonymous' is distinct from 'true'
 and case when jsonb_typeof((select auth.jwt())->'exp')='number' then ((select auth.jwt())->>'exp')::numeric>extract(epoch from statement_timestamp()) else false end
 and exists(select 1 from adiguncabinlighting_private.verified_sessions verified
 join auth.sessions provider on provider.id=verified.session_id and provider.user_id=verified.user_id
 join auth.users person on person.id=verified.user_id
 where verified.user_id=(select auth.uid()) and verified.session_id::text=(select auth.jwt())->>'session_id'
 and verified.expires_at>statement_timestamp() and (provider.not_after is null or provider.not_after>statement_timestamp()) and person.email_confirmed_at is not null)
$$;
create function public.adiguncabinlighting_revoke_product_session() returns boolean language plpgsql volatile security definer set search_path='' as $$
begin delete from adiguncabinlighting_private.verified_sessions where user_id=(select auth.uid()) and session_id::text=(select auth.jwt())->>'session_id';return found;end$$;
revoke all on function public.adiguncabinlighting_revoke_product_session() from public,anon,authenticated;
grant execute on function public.adiguncabinlighting_revoke_product_session() to authenticated;
create schema adiguncabinlighting;
grant usage on schema adiguncabinlighting to authenticated;
create table adiguncabinlighting.profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '' check(char_length(display_name)<=120),
 avatar_data_url text not null default '' check(length(avatar_data_url)<=350000 and (avatar_data_url='' or avatar_data_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$')),
 updated_at timestamptz not null default now()
);
create table adiguncabinlighting.projects(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id) on delete cascade,
 native_id text not null check(length(native_id) between 1 and 200),title text not null check(char_length(title) between 1 and 120),
 document jsonb not null check(octet_length(document::text)<=5000000 and coalesce(jsonb_typeof(document)='object' and document->>'kind'='AdigunCabinLightingProject' and document->>'schemaVersion'='1' and document->>'projectId'=native_id and jsonb_typeof(document->'state')='object' and document->'state'->>'projectName'=title,false)),
 revision integer not null default 1 check(revision>0),updated_at timestamptz not null default now()
);
revoke all on adiguncabinlighting.profiles,adiguncabinlighting.projects from public,anon,authenticated;
grant select,insert,update,delete on adiguncabinlighting.profiles,adiguncabinlighting.projects to authenticated;
alter table adiguncabinlighting.profiles enable row level security;
alter table adiguncabinlighting.projects enable row level security;
create policy profile_owner on adiguncabinlighting.profiles for all to authenticated using(user_id=(select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)) with check(user_id=(select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false));
create policy profile_verified on adiguncabinlighting.profiles as restrictive for all to authenticated using((select adiguncabinlighting_private.has_verified_session())) with check((select adiguncabinlighting_private.has_verified_session()));
create policy project_owner on adiguncabinlighting.projects for all to authenticated using(owner_id=(select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)) with check(owner_id=(select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false));
create policy project_verified on adiguncabinlighting.projects as restrictive for all to authenticated using((select adiguncabinlighting_private.has_verified_session())) with check((select adiguncabinlighting_private.has_verified_session()));
create function adiguncabinlighting.stamp_private_project() returns trigger language plpgsql set search_path='' as $$begin if new.owner_id<>old.owner_id or new.native_id<>old.native_id then raise exception 'Immutable project owner/identity';end if;new.revision=old.revision+1;new.updated_at=statement_timestamp();return new;end$$;
revoke all on function adiguncabinlighting.stamp_private_project() from public,anon;
grant execute on function adiguncabinlighting.stamp_private_project() to authenticated;
create trigger stamp_private_project before update on adiguncabinlighting.projects for each row execute function adiguncabinlighting.stamp_private_project();
create index cabin_private_projects_owner_updated on adiguncabinlighting.projects(owner_id,updated_at desc);
-- One same-product RPC keeps PostgREST's exposed schema list unchanged.
create function public.adiguncabinlighting_private_workspace(payload jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare operation text:=payload->>'operation';owner uuid:=(select auth.uid());result jsonb;changed integer;
begin
 if owner is null or not (select adiguncabinlighting_private.has_verified_session()) or coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false) then raise insufficient_privilege using message='Verified product session required';end if;
 if payload->>'expectedOwner' is distinct from owner::text then raise insufficient_privilege using message='Account workspace changed';end if;
 if operation='profile-read' then
  select jsonb_build_object('displayName',display_name,'avatar',avatar_data_url) into result from adiguncabinlighting.profiles where user_id=owner;
  return coalesce(result,'{"displayName":"","avatar":""}'::jsonb);
 elsif operation='profile-save' then
  insert into adiguncabinlighting.profiles(user_id,display_name,avatar_data_url) values(owner,payload->>'displayName',payload->>'avatar') on conflict(user_id) do update set display_name=excluded.display_name,avatar_data_url=excluded.avatar_data_url,updated_at=statement_timestamp();
  return jsonb_build_object('saved',true);
 elsif operation='project-list' then
  select coalesce(jsonb_agg(row_to_json(items)),'[]'::jsonb) into result from(select id,native_id,title,revision,updated_at from adiguncabinlighting.projects where owner_id=owner order by updated_at desc limit 200) items;return result;
 elsif operation='project-read' then
  select to_jsonb(p) into result from adiguncabinlighting.projects p where p.id=(payload->>'id')::uuid and p.owner_id=owner;return result;
 elsif operation='project-save' then
  if payload->>'id' is null then
   insert into adiguncabinlighting.projects(owner_id,native_id,title,document) values(owner,payload->'document'->>'projectId',payload->'document'->'state'->>'projectName',payload->'document') returning to_jsonb(adiguncabinlighting.projects.*) into result;
  else
   update adiguncabinlighting.projects p set title=payload->'document'->'state'->>'projectName',document=payload->'document' where p.id=(payload->>'id')::uuid and p.owner_id=owner and p.revision=(payload->>'revision')::integer and p.native_id=payload->'document'->>'projectId' returning to_jsonb(p) into result;
   if result is null then raise exception using errcode='40001',message='Project changed or unavailable';end if;
  end if;return result;
 elsif operation='project-delete' then
  delete from adiguncabinlighting.projects p where p.id=(payload->>'id')::uuid and p.owner_id=owner and p.revision=(payload->>'revision')::integer;
  get diagnostics changed=row_count;if changed<>1 then raise exception using errcode='40001',message='Project changed or unavailable';end if;return '{"deleted":true}'::jsonb;
 end if;
 raise exception using errcode='22023',message='Unknown workspace operation';
end$$;
revoke all on function public.adiguncabinlighting_private_workspace(jsonb) from public,anon;
grant execute on function public.adiguncabinlighting_private_workspace(jsonb) to authenticated;
