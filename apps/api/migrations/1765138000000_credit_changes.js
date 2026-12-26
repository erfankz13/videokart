export const up = (pgm) =>
  pgm.sql(`CREATE TABLE credit_changes(
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 period_id uuid, previous integer NOT NULL, allowance integer NOT NULL,
 reason text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now())`);
export const down = (pgm) => pgm.dropTable('credit_changes');
