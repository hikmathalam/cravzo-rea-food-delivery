begin;

alter table public.pricing_rules
  add column rate_basis_points integer check (rate_basis_points between 0 and 10000),
  add constraint pricing_rules_cart_tax_rate check (
    (code = 'cart-simulated-tax' and rate_basis_points is not null and amount_paise = 0)
    or (code <> 'cart-simulated-tax' and rate_basis_points is null)
  );

-- Project-specific simulated cart fees and promotion. Preserve any other pricing rules.
insert into public.pricing_rules (code, name, amount_paise, rate_basis_points) values
  ('cart-delivery', 'Demo delivery fee', 3000, null),
  ('cart-free-delivery-minimum', 'Demo free delivery subtotal', 49900, null),
  ('cart-platform', 'Demo platform fee', 500, null),
  ('cart-packaging', 'Demo packaging fee', 1000, null),
  ('cart-simulated-tax', 'Demo simulated tax', 0, 500),
  ('cart-first50-minimum', 'FIRST50 demo minimum subtotal', 29900, null),
  ('cart-first50-discount', 'FIRST50 demo discount', 5000, null);

grant select (code, amount_paise, rate_basis_points, is_active)
  on public.pricing_rules to anon, authenticated;

create policy pricing_rules_cart_read on public.pricing_rules for select to anon, authenticated
using (
  is_active and code in (
    'cart-delivery', 'cart-free-delivery-minimum', 'cart-platform', 'cart-packaging',
    'cart-simulated-tax', 'cart-first50-minimum', 'cart-first50-discount'
  )
);

commit;
