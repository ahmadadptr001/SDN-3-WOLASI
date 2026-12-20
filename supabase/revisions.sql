-- Tolak kiriman lama saat dua pengelola mengubah data yang sama.
begin;
create or replace function public.wolasi_next_revision() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.revision := case when tg_op = 'INSERT' then 1 else old.revision + 1 end;
  return new;
end $$;
revoke all on function public.wolasi_next_revision() from public,anon,authenticated;

do $$
declare t text;
begin
  foreach t in array array['wolasi_school','wolasi_members','wolasi_accreditations','wolasi_team',
      'wolasi_gallery','wolasi_facilities','wolasi_posts','wolasi_works','wolasi_pages','wolasi_inbox'] loop
    execute format('alter table public.%I add column if not exists revision integer not null default 1', t);
    execute format('drop trigger if exists wolasi_next_revision on public.%I',t);
    execute format('create trigger wolasi_next_revision before insert or update on public.%I for each row execute function public.wolasi_next_revision()',t);
  end loop;
end $$;

create or replace function public.wolasi_edit_statistics(
  p_revision integer,p_semester text, p_students integer[], p_groups integer[], p_teachers integer,
  p_staff integer, p_certified integer, p_graduates integer, p_classrooms integer
) returns integer language plpgsql security invoker set search_path = ''
as $$
begin
  perform 1 from public.wolasi_school where npsn='40402013' and revision=p_revision for update;
  if not found then raise exception 'Versi data sudah berubah' using errcode='40001'; end if;
  perform public.wolasi_save_statistics(p_semester,p_students,p_groups,p_teachers,p_staff,p_certified,p_graduates,p_classrooms);
  return (select revision from public.wolasi_school where npsn='40402013');
end $$;
revoke all on function public.wolasi_edit_statistics(integer,text,integer[],integer[],integer,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.wolasi_edit_statistics(integer,text,integer[],integer[],integer,integer,integer,integer,integer) to service_role;
notify pgrst, 'reload schema';
commit;
