import { useEffect, useRef, useState } from 'react';
import { emptyProduct, type Product } from './product';
import { DraftConflict, DraftStore } from './storage';

export function useProduct() {
  const [store] = useState(() => new DraftStore());
  const [product, setProduct] = useState(emptyProduct);
  const current = useRef(product);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<
    'empty' | 'saving' | 'saved' | 'failed' | 'conflict'
  >('empty');
  const sequence = useRef(0);
  const latestSave = useRef(Promise.resolve(true));
  const lastEdit = useRef(Date.now());

  useEffect(() => {
    let active = true;
    store
      .load()
      .then((saved) => {
        if (!active || !saved) return;
        current.current = saved;
        setProduct(saved);
        setStatus('saved');
      })
      .catch(() => {
        if (active) setStatus('failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [store]);

  function persist(next: Product | null) {
    const version = ++sequence.current;
    setStatus('saving');
    latestSave.current = store
      .write(next, lastEdit.current)
      .then(() => {
        if (version === sequence.current) setStatus(next ? 'saved' : 'empty');
        return true;
      })
      .catch((error: unknown) => {
        if (version === sequence.current)
          setStatus(error instanceof DraftConflict ? 'conflict' : 'failed');
        return false;
      });
    return latestSave.current;
  }
  function update(patch: Partial<Product>) {
    lastEdit.current = Date.now();
    current.current = { ...current.current, ...patch };
    setProduct(current.current);
    return persist(current.current);
  }
  async function erase() {
    const ok = await persist(null);
    if (!ok) return false;
    current.current = emptyProduct();
    setProduct(current.current);
    return ok;
  }
  function saveForReview() {
    return status === 'failed' ? persist(current.current) : latestSave.current;
  }
  return { product, loading, status, update, erase, saveForReview };
}
