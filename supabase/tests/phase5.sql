begin;

set local role anon;
do $$
begin
  assert (select count(code) from public.pricing_rules) = 7, 'Only active cart rules should be public';
  assert (select amount_paise from public.pricing_rules where code = 'cart-delivery') = 3000, 'Demo delivery fee';
  assert (select amount_paise from public.pricing_rules where code = 'cart-free-delivery-minimum') = 49900, 'Free-delivery threshold';
  assert (select rate_basis_points from public.pricing_rules where code = 'cart-simulated-tax') = 500, '5 percent demo tax';
  begin
    update public.pricing_rules set amount_paise = 1 where code = 'cart-delivery';
    raise exception 'Anonymous pricing write unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role service_role;
update public.pricing_rules set amount_paise = 3200 where code = 'cart-delivery';
reset role;
set local role anon;
do $$
begin
  assert (select amount_paise from public.pricing_rules where code = 'cart-delivery') = 3200, 'Authorized rule changes should take effect';
end;
$$;

rollback;
