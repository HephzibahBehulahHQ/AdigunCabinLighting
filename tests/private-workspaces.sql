-- Disposable PostgreSQL fixture; no real user, mail, hosted database or secrets.
create role anon;
create role authenticated;
create schema auth;
create schema extensions;
create extension pgcrypto schema extensions;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
grant usage on schema auth to authenticated,anon;
\i /work/supabase/migrations/202611220001_adiguncabinlighting_product_accounts.sql
\i /work/supabase/migrations/DRAFT_20261220_private_workspaces.sql
insert into auth.users(id,email) values ('11111111-1111-4111-a111-111111111111','a@example.test'),('22222222-2222-4222-a222-222222222222','b@example.test');
insert into auth.sessions(id,user_id) values ('33333333-3333-4333-a333-333333333333','11111111-1111-4111-a111-111111111111'),('44444444-4444-4444-a444-444444444444','22222222-2222-4222-a222-222222222222');
insert into adiguncabinlighting_private.product_accounts(user_id,login_email,password_hash) select id,email,'test-only-no-real-password' from auth.users;
insert into adiguncabinlighting_private.verified_sessions(session_id,user_id,expires_at) select id,user_id,statement_timestamp()+interval '1 hour' from auth.sessions;
insert into adiguncabinlighting.projects(id,owner_id,native_id,title,document) values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','11111111-1111-4111-a111-111111111111','A','A project','{"kind":"AdigunCabinLightingProject","schemaVersion":1,"projectId":"A","state":{"projectName":"A project"}}'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','22222222-2222-4222-a222-222222222222','B','B project','{"kind":"AdigunCabinLightingProject","schemaVersion":1,"projectId":"B","state":{"projectName":"B project"}}');
set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"33333333-3333-4333-a333-333333333333","is_anonymous":false,"exp":2100000000}';
set role authenticated;
do $$ declare affected integer; begin
 assert (select count(*)=1 from adiguncabinlighting.projects),'A list only own';
 assert not exists(select 1 from adiguncabinlighting.projects where id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),'A direct B read denied';
 update adiguncabinlighting.projects set title='forged' where id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';get diagnostics affected=row_count;assert affected=0,'A overwrite B denied';
 delete from adiguncabinlighting.projects where id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';get diagnostics affected=row_count;assert affected=0,'A delete B denied';
 begin insert into adiguncabinlighting.projects(owner_id,native_id,title,document) values('22222222-2222-4222-a222-222222222222','forged','forged','{"kind":"AdigunCabinLightingProject","schemaVersion":1,"projectId":"forged","state":{"projectName":"forged"}}');raise exception 'forged owner accepted';exception when insufficient_privilege then null;end;
 insert into adiguncabinlighting.profiles(user_id,display_name) values ('11111111-1111-4111-a111-111111111111','A profile');
 begin update adiguncabinlighting.profiles set avatar_data_url='data:image/svg+xml;base64,AAAA';raise exception 'SVG accepted';exception when check_violation then null;end;
 update adiguncabinlighting.projects set title='revision2',document=jsonb_set(document,'{state,projectName}','"revision2"') where id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa' and revision=1;
 assert (select revision=2 from adiguncabinlighting.projects where id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),'revision increments';
 update adiguncabinlighting.projects set title='stale',document=jsonb_set(document,'{state,projectName}','"stale"') where id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa' and revision=1;get diagnostics affected=row_count;assert affected=0,'stale overwrite denied';
end $$;
reset role;
set request.jwt.claims='{"sub":"22222222-2222-4222-a222-222222222222","session_id":"44444444-4444-4444-a444-444444444444","is_anonymous":false,"exp":2100000000}';
set role authenticated;
do $$ begin
 assert (select count(*)=1 from adiguncabinlighting.projects),'B list only own';
 assert not exists(select 1 from adiguncabinlighting.projects where id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),'B direct A denied';
 assert not exists(select 1 from adiguncabinlighting.profiles),'B cannot read A profile';
 insert into adiguncabinlighting.profiles(user_id,display_name) values('22222222-2222-4222-a222-222222222222','B profile');
 assert (select count(*)=1 from adiguncabinlighting.profiles),'B profile separate';
end $$;
reset role;
set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"33333333-3333-4333-a333-333333333333","is_anonymous":true,"exp":2100000000}';
set role authenticated;
do $$ begin assert not exists(select 1 from adiguncabinlighting.projects),'anonymous Auth cannot read projects';assert not exists(select 1 from adiguncabinlighting.profiles),'anonymous Auth cannot read profiles';end $$;
reset role;
set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"99999999-9999-4999-a999-999999999999","is_anonymous":false,"exp":2100000000}';
set role authenticated;
do $$ begin assert not exists(select 1 from adiguncabinlighting.projects),'unverified session denied projects';assert not exists(select 1 from adiguncabinlighting.profiles),'unverified session denied profiles';end $$;
reset role;
set role anon;
do $$ begin begin perform 1 from adiguncabinlighting.projects;raise exception 'unauthenticated role read accepted';exception when insufficient_privilege then null;end;end $$;
reset role;
select 'PASS: actual PostgreSQL owner isolation, profile policies, anonymous/unverified denial and revision constraints' as result;

set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"33333333-3333-4333-a333-333333333333","is_anonymous":false,"exp":2100000000}';
set role authenticated;
do $$ declare record jsonb;begin
 assert jsonb_array_length(public.adiguncabinlighting_private_workspace('{"expectedOwner":"11111111-1111-4111-a111-111111111111","operation":"project-list"}'))=1,'RPC list only own';
 assert public.adiguncabinlighting_private_workspace('{"expectedOwner":"11111111-1111-4111-a111-111111111111","operation":"project-read","id":"bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb"}') is null,'RPC foreign read denied';
 record:=public.adiguncabinlighting_private_workspace('{"expectedOwner":"11111111-1111-4111-a111-111111111111","operation":"project-save","document":{"kind":"AdigunCabinLightingProject","schemaVersion":1,"projectId":"native-C","state":{"projectName":"C project"}}}');
 assert record->>'owner_id'='11111111-1111-4111-a111-111111111111','RPC owner comes only from authenticated subject';
 assert record->>'revision'='1','RPC insert revision';
 record:=public.adiguncabinlighting_private_workspace(jsonb_build_object('expectedOwner','11111111-1111-4111-a111-111111111111','operation','project-save','id',record->>'id','revision',1,'document',record->'document'));
 assert record->>'revision'='2','RPC update revision';
 begin perform public.adiguncabinlighting_private_workspace(jsonb_build_object('expectedOwner','11111111-1111-4111-a111-111111111111','operation','project-delete','id',record->>'id','revision',1));raise exception 'stale delete accepted';exception when serialization_failure then null;end;
 perform public.adiguncabinlighting_private_workspace(jsonb_build_object('expectedOwner','11111111-1111-4111-a111-111111111111','operation','project-delete','id',record->>'id','revision',2));
 assert public.adiguncabinlighting_private_workspace(jsonb_build_object('expectedOwner','11111111-1111-4111-a111-111111111111','operation','project-read','id',record->>'id')) is null,'RPC delete acknowledged';
end$$;
reset role;
select 'PASS: actual RPC insert/update/read/list/delete and stale revision' as result;

set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"33333333-3333-4333-a333-333333333333","is_anonymous":false,"exp":1}';
set role authenticated;
do $$begin assert not adiguncabinlighting_private.has_verified_session(),'expired provider JWT denied';end$$;
reset role;
set request.jwt.claims='{"sub":"11111111-1111-4111-a111-111111111111","session_id":"33333333-3333-4333-a333-333333333333","is_anonymous":false,"exp":2100000000}';
set role authenticated;
do $$begin
 begin perform public.adiguncabinlighting_private_workspace('{"operation":"project-list","expectedOwner":"22222222-2222-4222-a222-222222222222"}');raise exception 'stale owner accepted';exception when insufficient_privilege then null;end;
 assert public.adiguncabinlighting_revoke_product_session(),'own verified session revocation';
 assert not adiguncabinlighting_private.has_verified_session(),'revoked session denied';
 begin perform public.adiguncabinlighting_private_workspace('{"operation":"project-list","expectedOwner":"11111111-1111-4111-a111-111111111111"}');raise exception 'revoked call accepted';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Provider lifecycle checks use real role switching, not client-side visibility.
insert into adiguncabinlighting_private.verified_sessions(session_id,user_id,expires_at) values('33333333-3333-4333-a333-333333333333','11111111-1111-4111-a111-111111111111',now()+interval '1 hour');
update auth.sessions set not_after=now()-interval '1 second' where id='33333333-3333-4333-a333-333333333333';
set role authenticated;
do $$begin assert not adiguncabinlighting_private.has_verified_session(),'provider expiry denied';end$$;
reset role;
update auth.sessions set not_after=null where id='33333333-3333-4333-a333-333333333333';
update auth.users set email_confirmed_at=null where id='11111111-1111-4111-a111-111111111111';
set role authenticated;
do $$begin assert not adiguncabinlighting_private.has_verified_session(),'unconfirmed email denied';end$$;
reset role;
do $$begin assert not has_table_privilege('authenticated','adiguncabinlighting.projects','TRUNCATE'),'authenticated truncate not granted';end$$;
