export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE sandbox_orders (
      id uuid PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan text NOT NULL CHECK (plan IN ('basic', 'pro')),
      amount integer NOT NULL,
      allowance integer NOT NULL,
      status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
      created_at timestamptz NOT NULL DEFAULT now(),
      starts_at timestamptz,
      ends_at timestamptz
    );
    CREATE INDEX sandbox_orders_user_period ON sandbox_orders (user_id, starts_at, ends_at);
    ALTER TABLE render_attempts ADD COLUMN period_id uuid REFERENCES sandbox_orders(id) ON DELETE CASCADE;
    CREATE INDEX render_attempts_period ON render_attempts (period_id);
  `);
};
export const down = (pgm) => {
  pgm.sql(
    'ALTER TABLE render_attempts DROP COLUMN period_id; DROP TABLE sandbox_orders;',
  );
};
