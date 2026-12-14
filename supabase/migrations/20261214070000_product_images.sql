-- Product photos — competitor research (Shopify POS, Square, Lightspeed)
-- showed every major retail POS shows a product image in its quick-add
-- grid; `products.image_url` already existed (used for Shopify-synced
-- photos) but nothing let a store upload one manually. See DECISIONS.md.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- Path is "{store_id}/{product_id}.{ext}" so membership can be checked
-- from the path alone, the same approach as the sales/returns tables.
create policy product_images_select on storage.objects
  for select using (bucket_id = 'product-images');

create policy product_images_write_own_store on storage.objects
  for insert
  with check (
    bucket_id = 'product-images'
    and is_member((storage.foldername(name))[1]::uuid)
  );

create policy product_images_update_own_store on storage.objects
  for update
  using (
    bucket_id = 'product-images'
    and is_member((storage.foldername(name))[1]::uuid)
  );

create policy product_images_delete_own_store on storage.objects
  for delete
  using (
    bucket_id = 'product-images'
    and is_member((storage.foldername(name))[1]::uuid)
  );
