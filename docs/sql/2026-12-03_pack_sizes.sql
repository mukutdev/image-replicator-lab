-- B6 more pack sizes (step 1 of the UI work): add a 5-pack and a 10-pack next to the 3-pack.
-- Fields copied from pack_3. Prices are editable later in Admin -> Pricing.
-- employer_posting_options() and the payments fn order packs by sort_order, quantity, so pack_3 stays the default/first pack.
-- Undo: delete from public.price_settings where key in ('pack_5', 'pack_10');
insert into public.price_settings (key, label, cents, kind, charged_at_checkout, note, sort_order, quantity, includes, interviews_included)
values
  ('pack_5',  'Blast 5-pack',  35000, 'pack', true, '5 Standard posts, never expire',  3, 5,  array['5 Blast posts',  'Everything in Blast on each post', 'Use them any time'], null),
  ('pack_10', 'Blast 10-pack', 65000, 'pack', true, '10 Standard posts, never expire', 3, 10, array['10 Blast posts', 'Everything in Blast on each post', 'Use them any time'], null)
on conflict (key) do nothing;
