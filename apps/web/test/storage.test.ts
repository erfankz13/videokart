import 'fake-indexeddb/auto';
import { it, expect, vi } from 'vitest';
import { emptyProduct } from '../src/studio/product';
import {
  DraftStore,
  DraftConflict,
  DRAFT_LIFETIME,
} from '../src/studio/storage';

it('restores text, chip order and original photo bytes after reopening', async () => {
  const name = crypto.randomUUID();
  const store = new DraftStore(name);
  const draft = {
    ...emptyProduct(),
    name: 'مدل A1',
    specs: ['A', 'B'],
    specInput: 'ناتمام',
    photos: [
      {
        id: 'p',
        blob: new Blob(['photo']),
        name: 'p.jpg',
        width: 800,
        height: 400,
      },
    ],
  };
  await store.write(draft);
  const restored = await new DraftStore(name).load();
  expect(restored?.name).toBe(draft.name);
  expect(restored?.specs).toEqual(draft.specs);
  expect(restored?.specInput).toBe('ناتمام');
  expect(await restored?.photos[0]?.blob.text()).toBe('photo');
});
it('purges at seven days after the last edit; reading does not renew retention', async () => {
  const store = new DraftStore(crypto.randomUUID());
  await store.write(emptyProduct(), 100);
  await store.write(emptyProduct(), 200);
  expect(await store.load(199 + DRAFT_LIFETIME)).toBeDefined();
  expect(await store.load(200 + DRAFT_LIFETIME)).toBeUndefined();
  expect(await store.load(300)).toBeUndefined();
});
it('orders pending writes before a confirmed deletion', async () => {
  const store = new DraftStore(crypto.randomUUID());
  await Promise.all([
    store.write(emptyProduct()),
    store.write({ ...emptyProduct(), name: 'later' }),
    store.write(null),
  ]);
  expect(await store.load()).toBeUndefined();
});
it('protects deletion against an old editor in another tab', async () => {
  const name = crypto.randomUUID();
  const first = new DraftStore(name),
    second = new DraftStore(name);
  await first.write(emptyProduct());
  await second.load();
  await first.write(null);
  await expect(
    second.write({ ...emptyProduct(), name: 'old' }),
  ).rejects.toBeInstanceOf(DraftConflict);
  expect(await first.load()).toBeUndefined();
});
it('reports storage failure and permits a later retry', async () => {
  const store = new DraftStore(crypto.randomUUID());
  vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
    throw new DOMException('Unavailable', 'SecurityError');
  });
  await expect(store.write(emptyProduct())).rejects.toThrow('Unavailable');
  await store.write(emptyProduct());
  expect(await store.load()).toBeDefined();
});

it('restores per-image adjustments independently of order and new photo identities', async () => {
  const store = new DraftStore(crypto.randomUUID());
  const photo = {
    id: 'old',
    blob: new Blob(['photo']),
    name: 'a.png',
    width: 1600,
    height: 900,
    adjustment: { scale: 0.6, x: 0.8, y: -0.5 },
  };
  const fresh = {
    id: 'new',
    blob: new Blob(['new']),
    name: 'a.png',
    width: 900,
    height: 1600,
  };
  await store.write({ ...emptyProduct(), name: 'X', photos: [fresh, photo] });
  const result = await store.load();
  expect(result?.photos[0]?.adjustment).toBeUndefined();
  expect(result?.photos[1]?.adjustment).toEqual(photo.adjustment);
  await store.write({ ...emptyProduct(), photos: [fresh] });
  expect((await store.load())?.photos[0]?.adjustment).toBeUndefined();
});
