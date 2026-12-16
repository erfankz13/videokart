import { useState, useRef, useEffect } from 'react';
import { soundtrack, type Direction } from '@videokart/renderer';
import type { Product } from './product';

export function useMedia(product: Product, d: Direction) {
  const [audio, setAudio] = useState<Awaited<ReturnType<typeof soundtrack>>>();
  const [logo, setLogo] = useState<HTMLImageElement>();
  const [logoError, setLogoError] = useState('');
  const [audioError, setAudioError] = useState('');
  const file = d.classic ? null : product.logoFile;
  useEffect(() => {
    let active = true;
    setAudio(undefined);
    setAudioError('');
    if (!d.music) return;
    const id = setTimeout(() => {
      void soundtrack(d, product.soundtrackFile ?? undefined)
        .then((result) => {
          if (active) setAudio(result);
        })
        .catch(() => {
          if (active)
            setAudioError(
              'فایل صوتی قابل استفاده انتخاب کنید یا موسیقی را خاموش کنید.',
            );
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [
    d.music,
    d.seconds,
    d.gain,
    d.fadeIn,
    d.fadeOut,
    d.offset,
    d.loop,
    product.soundtrackFile,
  ]);
  useEffect(() => {
    setLogo(undefined);
    setLogoError('');
    if (!file) return;
    let active = true;
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.src = url;
    void image
      .decode()
      .then(() => {
        if (active) setLogo(image);
      })
      .catch(() => {
        if (active)
          setLogoError('فایل لوگو خوانا نیست. آن را حذف یا جایگزین کنید.');
      });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  const pending = Boolean((file && !logo) || (d.music && !audio));
  return {
    assets: { logo, beats: audio?.beats },
    buffer: audio?.buffer,
    pending,
    error: logoError || audioError,
  };
}
export function usePlayback(buffer: AudioBuffer | undefined, duration: number) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const audio = useRef<AudioContext | null>(null);
  const [revision, setRevision] = useState(0);
  function seek(ms: number) {
    setPlaying(false);
    setTime(Math.min(duration, ms));
  }
  function play(restart = false) {
    if (buffer) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
    if (restart || time >= duration) setTime(0);
    setPlaying(true);
    setRevision((n) => n + 1);
  }
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!playing) return;
    const source = buffer && audio.current?.createBufferSource();
    if (source && audio.current && buffer) {
      source.buffer = buffer;
      source.playbackRate.value = speed;
      source.connect(audio.current.destination);
      source.start(0, time / 1000);
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.min(duration, time + (now - start) * speed);
      setTime(Math.round(next));
      if (next < duration) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      source?.stop();
      source?.disconnect();
    };
  }, [playing, revision, speed, buffer, duration]);
  return { playing, setPlaying, speed, setSpeed, time, play, seek };
}
