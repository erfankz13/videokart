export function normalizePhone(value: unknown) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\s()-]/g, '')
    .replace(/[۰-۹٠-٩]/g, (digit) =>
      String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10),
    );
}

export function iranianMobile(value: unknown) {
  const phone = normalizePhone(value);
  const local = phone.replace(/^(?:\+98|0098|98)(?=9\d{9}$)/, '0');
  return /^09\d{9}$/.test(local) ? local : null;
}

export function phoneCandidates(value: string) {
  const local = iranianMobile(value);
  if (!local) return [value];
  const national = local.slice(1);
  return [local, '+98' + national, '98' + national, '0098' + national];
}
