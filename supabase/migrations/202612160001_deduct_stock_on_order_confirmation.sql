-- Deduz o estoque automaticamente quando o pedido é confirmado.
-- A marcação no próprio pedido garante que a baixa aconteça apenas uma vez.

alter table public.orders
  add column if not exists stock_deducted_at timestamptz;

create or replace function public.deduct_order_stock_on_confirmation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_available integer;
begin
  -- Somente estes status representam venda confirmada.
  if new.status not in ('paid', 'processing', 'shipped', 'delivered') then
    return new;
  end if;

  -- O pedido já teve seu estoque baixado anteriormente.
  if new.stock_deducted_at is not null then
    return new;
  end if;

  if not exists (
    select 1
    from public.order_items oi
    where oi.order_id = new.id
  ) then
    raise exception 'ORDER_HAS_NO_ITEMS';
  end if;

  -- Agrupa linhas repetidas da mesma apresentação.
  for v_item in
    select
      oi.variant_id,
      oi.product_name,
      oi.variant_name,
      sum(oi.quantity)::integer as quantity
    from public.order_items oi
    where oi.order_id = new.id
    group by oi.variant_id, oi.product_name, oi.variant_name
    order by oi.variant_id
  loop
    if v_item.variant_id is null then
      raise exception 'ORDER_VARIANT_UNAVAILABLE: % / %',
        v_item.product_name, v_item.variant_name;
    end if;

    update public.product_variants
    set
      stock_quantity = stock_quantity - v_item.quantity,
      updated_at = now()
    where id = v_item.variant_id
      and stock_quantity >= v_item.quantity;

    if not found then
      select stock_quantity
      into v_available
      from public.product_variants
      where id = v_item.variant_id;

      if not found then
        raise exception 'ORDER_VARIANT_NOT_FOUND: % / %',
          v_item.product_name, v_item.variant_name;
      end if;

      raise exception 'INSUFFICIENT_STOCK: % / % — solicitado: %, disponível: %',
        v_item.product_name, v_item.variant_name,
        v_item.quantity, v_available;
    end if;
  end loop;

  update public.orders
  set stock_deducted_at = now()
  where id = new.id
    and stock_deducted_at is null;

  return new;
end;
$$;

drop trigger if exists trg_deduct_order_stock_on_confirmation
  on public.orders;

create trigger trg_deduct_order_stock_on_confirmation
after update of status on public.orders
for each row
when (old.status is distinct from new.status)
execute function public.deduct_order_stock_on_confirmation();
