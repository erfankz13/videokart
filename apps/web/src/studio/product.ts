import type {
  AccentId,
  Direction,
  ImageAdjustment,
  MotionVariation,
  TemplateId,
} from '@videokart/renderer';
export interface ProductPhoto {
  adjustment?: ImageAdjustment;
  id: string;
  blob: Blob;
  name: string;
  width: number;
  height: number;
}
export interface Product {
  direction?: Partial<Direction>;
  soundtrackFile?: File | null;
  logoFile?: File | null;
  photos: ProductPhoto[];
  name: string;
  promotion: string;
  priceMode: 'amount' | 'hidden' | 'custom';
  amount: string;
  priceText: string;
  specs: string[];
  specInput: string;
  template?: TemplateId;
  accent?: AccentId;
  motionStyle?: MotionVariation;
}
export function emptyProduct(): Product {
  return {
    photos: [],
    name: '',
    promotion: '',
    priceMode: 'hidden',
    amount: '',
    priceText: '',
    specs: [],
    specInput: '',
    template: 'tech',
    accent: 'violet',
  };
}
export const MAX_PHOTOS = 10;
export const LOW_RESOLUTION = 480;
export function isLowResolution(photo: ProductPhoto) {
  return Math.min(photo.width, photo.height) < LOW_RESOLUTION;
}
export const fa = (number: number) => number.toLocaleString('fa-IR');
export function formatAmount(input: string): string | null {
  const digits = input
    .trim()
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660));
  if (!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(digits)) return null;
  return BigInt(digits.replace(/[,٬]/g, '')).toLocaleString('fa-IR');
}
export function displayPrice(product: Product) {
  if (product.priceMode === 'custom') return product.priceText;
  const amount = product.priceMode === 'amount' && formatAmount(product.amount);
  return amount ? amount + ' تومان' : '';
}
export function specifications(input: string) {
  return input
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
}
export function move<T>(items: T[], from: number, to: number) {
  if (
    from < 0 ||
    from >= items.length ||
    to < 0 ||
    to >= items.length ||
    from === to
  )
    return items;
  const result = items.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
export function problems(product: Product, capacity?: { maxSpecs: number }) {
  const errors: string[] = [];
  if (
    !product.photos.length ||
    product.photos.length > (product.direction?.classic ? 5 : MAX_PHOTOS)
  )
    errors.push(
      product.direction?.classic
        ? 'برای حالت دانشگاهی یک تا پنج عکس لازم است.'
        : 'بین یک تا ده تصویر محصول انتخاب کنید.',
    );
  if (!product.name.trim()) errors.push('نام محصول را وارد کنید.');
  if (product.priceMode === 'amount' && formatAmount(product.amount) === null)
    errors.push('قیمت را به تومان، با رقم‌های صحیح وارد کنید.');
  if (product.priceMode === 'custom' && !product.priceText.trim())
    errors.push('متن جایگزین قیمت را وارد کنید.');
  if (capacity && product.specs.length > capacity.maxSpecs)
    errors.push('تعداد مشخصات از ظرفیت قالب بیشتر است.');
  return errors;
}

async function decodePhoto(file: File): Promise<ProductPhoto> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const tag = String.fromCharCode(...bytes);
  const type =
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? 'image/jpeg'
      : tag.startsWith('\x89PNG\r\n\x1a\n')
        ? 'image/png'
        : tag.startsWith('RIFF') && tag.slice(8) === 'WEBP'
          ? 'image/webp'
          : '';
  if (!type || (file.type && file.type !== type))
    throw new Error('فقط تصویر JPG، PNG یا WebP پذیرفته می‌شود.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return {
      id: crypto.randomUUID(),
      blob: file,
      name: file.name,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  } catch {
    throw new Error('تصویر خوانده نشد؛ یک فایل سالم انتخاب کنید.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function collectPhotos(
  files: File[],
  existingCount: number,
  decode = decodePhoto,
  limit = MAX_PHOTOS,
) {
  const photos: ProductPhoto[] = [];
  const errors: string[] = [];
  for (const file of files) {
    if (existingCount + photos.length >= limit) {
      errors.push('حداکثر ' + fa(limit) + ' تصویر مجاز است.');
      break;
    }
    try {
      photos.push(await decode(file));
    } catch (error) {
      errors.push(
        file.name +
          ' — ' +
          (error instanceof Error ? error.message : 'تصویر خوانده نشد.'),
      );
    }
  }
  return { photos, errors };
}
