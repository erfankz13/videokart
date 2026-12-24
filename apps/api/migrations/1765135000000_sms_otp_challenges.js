export const up = (pgm) => {
  pgm.createTable('sms_otp_challenges', {
    phone: { type: 'text', primaryKey: true },
    id: { type: 'uuid', notNull: true, unique: true },
    code_hash: { type: 'text', notNull: true },
    requested_at: { type: 'timestamptz', notNull: true },
    expires_at: { type: 'timestamptz', notNull: true },
    delivered: { type: 'boolean', notNull: true, default: false },
    attempts: { type: 'integer', notNull: true, default: 0 },
    used_at: { type: 'timestamptz' },
  });
  pgm.createIndex('sms_otp_challenges', 'expires_at');
};

export const down = (pgm) => {
  pgm.dropTable('sms_otp_challenges');
};
