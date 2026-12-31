export const up = (pgm) => {
  pgm.sql(
    'ALTER TABLE sandbox_orders ADD COLUMN authority text UNIQUE, ADD COLUMN ref_id text',
  );
};
export const down = (pgm) => {
  pgm.sql(
    'ALTER TABLE sandbox_orders DROP COLUMN authority, DROP COLUMN ref_id',
  );
};
