-- هر کاربر اسم خودش را در همهٔ گروه‌هایش عوض می‌کند
alter table public.space_members add column if not exists old_names text[] not null default '{}';

create or replace function public.rename_me(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  p_name := btrim(p_name);
  if auth.uid() is null or p_name = '' or length(p_name) > 60 then raise exception 'invalid name'; end if;
  update space_members
     set old_names = array_remove(array_append(old_names, display_name), p_name), display_name = p_name
   where user_id = auth.uid() and display_name is distinct from p_name;
end $$;

revoke all on function public.rename_me(text) from public, anon;
grant execute on function public.rename_me(text) to authenticated;
