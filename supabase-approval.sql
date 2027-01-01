alter table public.shared_items add column if not exists status text not null default '';

create or replace function public.guard_shared_items() returns trigger
language plpgsql security definer set search_path = public as $$
declare boss boolean;  -- may approve: reminder creator or group owner
begin
  if auth.uid() is null then return new; end if;
  if new.created_by is distinct from old.created_by or new.space_id is distinct from old.space_id then
    raise exception 'forbidden';
  end if;
  boss := exists (select 1 from space_members m
    where m.space_id = old.space_id and m.user_id = auth.uid() and m.role = 'owner');
  if new.status is distinct from old.status then
    if new.status not in ('', 'pending', 'done') or (not boss and old.created_by is distinct from auth.uid() and 'done' in (new.status, old.status)) then
      raise exception 'forbidden';
    end if;
    if new.payload is not distinct from old.payload and new.deleted = old.deleted then return new; end if;
  end if;
  if old.created_by = auth.uid() then return new; end if;
  if new.deleted and boss then return new; end if;
  raise exception 'forbidden';
end $$;

drop trigger if exists guard_shared_items on public.shared_items;
create trigger guard_shared_items before update on public.shared_items
  for each row execute function public.guard_shared_items();

create or replace function public.set_item_status(p_item text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update shared_items i set status = p_status
   where i.id::text = p_item and exists (select 1 from space_members m
     where m.space_id = i.space_id and m.user_id = auth.uid());
  if not found then raise exception 'not found'; end if;
end $$;

revoke all on function public.set_item_status(text, text) from public, anon;
grant execute on function public.set_item_status(text, text) to authenticated;
