export const up = (pgm) => {
  pgm.createTable('render_attempts', {
    id: { type: 'uuid', primaryKey: true },
    user_id: {
      type: 'uuid',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    request_key: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true },
    expires_at: { type: 'timestamptz', notNull: true },
    completed_at: { type: 'timestamptz' },
    created_at: {
      type: 'timestamptz',
      notNull: true,
      default: pgm.func('now()'),
    },
  });
  pgm.addConstraint('render_attempts', 'render_attempts_user_request_key', {
    unique: ['user_id', 'request_key'],
  });
};
export const down = (pgm) => pgm.dropTable('render_attempts');
