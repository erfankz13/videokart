import type { SmsOtpOptions } from './sms-provider.ts';

export function testRegistrationAvailable(
  smsOtp: SmsOtpOptions | undefined,
  phone: string | undefined,
  demoCode: string | undefined,
) {
  return Boolean(
    !smsOtp &&
    phone &&
    /^99998\d{10}$/.test(phone) &&
    demoCode &&
    demoCode.length >= 16,
  );
}
