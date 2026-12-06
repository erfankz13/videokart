import { openDB, type DBSchema } from 'idb';
import type { Product } from './product';

export const DRAFT_LIFETIME = 7 * 24 * 60 * 60 * 1000;
interface DraftRecord {
  product: Product;
  edited: number;
  revision: string;
}
interface DraftDatabase extends DBSchema {
  drafts: { key: string; value: DraftRecord };
}
export class DraftConflict extends Error {}
export class DraftStore {
  private revision: string | undefined;
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly name = 'videokart-studio') {}
  private run<T>(operation: () => Promise<T>) {
    const result = this.pending.then(operation);
    this.pending = result.catch(() => {});
    return result;
  }
  private open() {
    return openDB<DraftDatabase>(this.name, 1, {
      upgrade(db) {
        db.createObjectStore('drafts');
      },
    });
  }
  load(now = Date.now()) {
    return this.run(async () => {
      const db = await this.open();
      try {
        const tx = db.transaction('drafts', 'readwrite');
        let record = await tx.store.get('latest');
        if (record && now - record.edited >= DRAFT_LIFETIME) {
          await tx.store.delete('latest');
          record = undefined;
        }
        await tx.done;
        this.revision = record?.revision;
        return record?.product;
      } finally {
        db.close();
      }
    });
  }
  write(product: Product | null, edited = Date.now()) {
    return this.run(async () => {
      const db = await this.open();
      try {
        const tx = db.transaction('drafts', 'readwrite');
        const current = await tx.store.get('latest');
        if (current?.revision !== this.revision) {
          await tx.done;
          throw new DraftConflict();
        }
        const revision = product ? crypto.randomUUID() : undefined;
        const mutation =
          product && revision
            ? tx.store.put({ product, edited, revision }, 'latest')
            : tx.store.delete('latest');
        await Promise.all([mutation, tx.done]);
        this.revision = revision;
      } finally {
        db.close();
      }
    });
  }
}
