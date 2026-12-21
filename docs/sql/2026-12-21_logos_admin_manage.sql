-- Dec 21 (Aron): admins can upload/replace any employer's logo from the admin employer panel (applied as migration logos_admin_manage).
create policy "logos: admin manages insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and private.is_admin());
create policy "logos: admin manages update" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and private.is_admin()) with check (bucket_id = 'logos' and private.is_admin());
create policy "logos: admin manages select" on storage.objects for select to authenticated
  using (bucket_id = 'logos' and private.is_admin());
