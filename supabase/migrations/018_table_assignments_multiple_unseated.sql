-- Multiple guests can share a table without an explicit seat_number (NULL).
-- UNIQUE NULLS NOT DISTINCT (table_id, seat_number) only allowed one NULL
-- seat per table, which broke assigning several people to the same table.

ALTER TABLE table_assignments
  DROP CONSTRAINT IF EXISTS table_assignments_table_id_seat_number_key;

CREATE UNIQUE INDEX IF NOT EXISTS table_assignments_table_id_seat_number_nonnull_key
  ON table_assignments (table_id, seat_number)
  WHERE seat_number IS NOT NULL;
