export const up = (pgm) => {
  pgm.addColumns('users', {
    first_name: { type: 'text' },
    last_name: { type: 'text' },
    email: { type: 'text' },
    password_hash: { type: 'text' },
  });
  pgm.addColumn('sessions', {
    otp_verified_at: { type: 'timestamptz' },
  });
  pgm.createTable('password_login_limits', {
    key: { type: 'text', primaryKey: true },
    attempts: { type: 'integer', notNull: true },
    expires_at: { type: 'timestamptz', notNull: true },
  });
  pgm.createIndex('password_login_limits', 'expires_at');
};

export const down = (pgm) => {
  pgm.dropTable('password_login_limits');
  pgm.dropColumn('sessions', 'otp_verified_at');
  pgm.dropColumns('users', [
    'first_name',
    'last_name',
    'email',
    'password_hash',
  ]);
};
