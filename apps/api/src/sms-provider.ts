export type SmsOtpOptions = {
  secret: string;
  sendCode(phone: string, code: string): Promise<void>;
};

const endpoint = 'https://payammatni.com/webservice/url/send.php';

// SendSMS returns one 18-digit tracking ID per successfully submitted recipient.
// The URL service returns JSON, so accept only one valid ID as a success.
function acceptedMessage(body: string) {
  const trimmed = body.trim();
  if (
    /^[1-9]\d{17}$/.test(trimmed) ||
    /^\[\s*[1-9]\d{17}\s*\]$/.test(trimmed)
  ) {
    return true;
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    const id =
      Array.isArray(parsed) && parsed.length === 1 ? parsed[0] : parsed;
    return typeof id === 'string' && /^[1-9]\d{17}$/.test(id);
  } catch {
    return false;
  }
}

export function createSmsProvider(
  environment: NodeJS.ProcessEnv,
  request: typeof fetch = fetch,
): SmsOtpOptions | undefined {
  if (environment.VIDEOKART_SMS_ENABLED !== '1') return undefined;
  const username = environment.VIDEOKART_SMS_USERNAME;
  const password = environment.VIDEOKART_SMS_PASSWORD;
  const sender = environment.VIDEOKART_SMS_SENDER;
  const secret = environment.VIDEOKART_OTP_SECRET;

  if (
    !username ||
    !password ||
    !sender ||
    !/^\d{5,17}$/.test(sender) ||
    !secret ||
    !/^[0-9a-f]{64}$/i.test(secret)
  ) {
    throw new Error(
      'Invalid SMS configuration. Check VIDEOKART_SMS_USERNAME, VIDEOKART_SMS_PASSWORD, VIDEOKART_SMS_SENDER and VIDEOKART_OTP_SECRET.',
    );
  }
  return {
    secret,
    async sendCode(phone, code) {
      const body = new URLSearchParams({
        method: 'sendsms',
        format: 'json',
        from: sender,
        to: phone,
        text: `VideoKart | ویدیوکارت\nکد ورود شما: ${code}\nاین کد را به دیگران ندهید.`,
        type: '0',
        username,
        password,
      });
      const response = await request(endpoint, {
        method: 'POST',
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok || !acceptedMessage(await response.text())) {
        throw new Error('SMS provider did not accept the message.');
      }
    },
  };
}
