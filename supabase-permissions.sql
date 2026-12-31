-- ویرایش فقط برای نویسنده؛ مالک گروه فقط حذف پیام دیگران
create or replace function public.guard_shared_items() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.created_by is distinct from old.created_by or new.space_id is distinct from old.space_id then
    raise exception 'forbidden';
  end if;
  if old.created_by = auth.uid() then return new; end if;
  if new.deleted and exists (select 1 from space_members m
      where m.space_id = old.space_id and m.user_id = auth.uid() and m.role = 'owner') then
    return new;
  end if;
  raise exception 'forbidden';
end $$;

drop trigger if exists guard_shared_items on public.shared_items;
create trigger guard_shared_items before update on public.shared_items
  for each row execute function public.guard_shared_items();
