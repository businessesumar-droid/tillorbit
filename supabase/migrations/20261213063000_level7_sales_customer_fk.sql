-- Level 4's `sales.customer_id` was added without a foreign key
-- because the `customers` table didn't exist yet (see its migration
-- comment). It exists now (Level 7) — add the constraint.
alter table sales
  add constraint sales_customer_id_fkey foreign key (customer_id) references customers (id);
