-- Allow "altar" as a canvas element on wedding_tables

ALTER TABLE wedding_tables DROP CONSTRAINT IF EXISTS wedding_tables_element_type_check;

ALTER TABLE wedding_tables
  ADD CONSTRAINT wedding_tables_element_type_check
    CHECK (element_type IN (
      'table', 'stage', 'dance_floor', 'bar',
      'stairs', 'wall', 'column', 'space', 'altar'
    ));
