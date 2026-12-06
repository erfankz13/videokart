import { useEffect, useState } from 'react';
import type { ProductPhoto } from './product';

export function LocalImage({
  photo,
  className = '',
  decorative = false,
}: {
  photo: ProductPhoto;
  className?: string;
  decorative?: boolean;
}) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(photo.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo.blob]);
  return url ? (
    <img className={className} src={url} alt={decorative ? '' : photo.name} />
  ) : null;
}
