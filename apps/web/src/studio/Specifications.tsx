import { useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../Shell';
import { move, specifications, type Product } from './product';

export function Specifications({
  product,
  update,
}: {
  product: Product;
  update: (patch: Partial<Product>) => void;
}) {
  const [edit, setEdit] = useState<number | null>(null);
  const [value, setValue] = useState('');
  function append(text: string) {
    update({
      specs: [...product.specs, ...specifications(text)],
      specInput: '',
    });
  }
  function reorder(by: number) {
    if (edit === null) return;
    update({ specs: move(product.specs, edit, edit + by) });
    setEdit(edit + by);
  }
  return (
    <section>
      <label htmlFor="spec-input">
        مشخصات کلیدی <small>اختیاری</small>
      </label>
      <div className="spec-field">
        <input
          id="spec-input"
          dir="auto"
          value={product.specInput}
          placeholder="مشخصه را بنویسید و Enter بزنید"
          onChange={(e) => update({ specInput: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              append(product.specInput);
            }
          }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text');
            if (!pasted.includes('|')) return;
            e.preventDefault();
            const field = e.currentTarget;
            append(
              product.specInput.slice(0, field.selectionStart ?? 0) +
                pasted +
                product.specInput.slice(
                  field.selectionEnd ?? field.value.length,
                ),
            );
          }}
        />
        <button
          type="button"
          className="icon-button"
          disabled={!product.specInput.trim()}
          aria-label="افزودن مشخصه"
          onClick={() => append(product.specInput)}
        >
          <Plus size={18} />
        </button>
      </div>
      {product.specs.length > 0 && (
        <div className="chips">
          {product.specs.map((s, i) => (
            <button
              type="button"
              key={i}
              aria-label={'ویرایش مشخصه ' + s}
              onClick={() => {
                setValue(s);
                setEdit(i);
              }}
            >
              <bdi>{s}</bdi>
              <Pencil size={12} />
            </button>
          ))}
        </div>
      )}
      {edit !== null && (
        <Modal title="ویرایش مشخصه" onClose={() => setEdit(null)}>
          <label htmlFor="edit-spec">متن مشخصه</label>
          <input
            id="edit-spec"
            dir="auto"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="tool-grid">
            <button disabled={edit === 0} onClick={() => reorder(-1)}>
              <ArrowRight />
              جایگاه قبل
            </button>
            <button
              disabled={edit === product.specs.length - 1}
              onClick={() => reorder(1)}
            >
              <ArrowLeft />
              جایگاه بعد
            </button>
            <button
              onClick={() => {
                update({ specs: product.specs.filter((_, i) => i !== edit) });
                setEdit(null);
              }}
            >
              <Trash2 />
              حذف مشخصه
            </button>
            <button
              disabled={!value.trim()}
              className="primary"
              onClick={() => {
                update({
                  specs: product.specs.map((s, i) => (i === edit ? value : s)),
                });
                setEdit(null);
              }}
            >
              ثبت تغییر
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
