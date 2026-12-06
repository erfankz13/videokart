import {
  API_V1_PATH,
  HEALTH_ROUTE,
  healthResponseSchema,
} from '@videokart/contracts';
import { useEffect, useState } from 'react';

const messages = {
  checking: 'در حال بررسی اتصال به سرور…',
  connected: 'ارتباط با سرور برقرار است.',
  unavailable: 'ارتباط با سرور برقرار نشد.',
};

export default function Diagnostics() {
  const [connection, setConnection] =
    useState<keyof typeof messages>('checking');

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5_000);
    let active = true;

    async function checkConnection() {
      try {
        const response = await fetch(`${API_V1_PATH}${HEALTH_ROUTE}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Health request failed');
        healthResponseSchema.parse(await response.json());
        if (active) setConnection('connected');
      } catch {
        if (active) setConnection('unavailable');
      } finally {
        clearTimeout(timeout);
      }
    }

    void checkConnection();

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return (
    <main>
      <h1 lang="en" dir="ltr">
        VideoKart
      </h1>
      <p role="status">{messages[connection]}</p>
    </main>
  );
}
