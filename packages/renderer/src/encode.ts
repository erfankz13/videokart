import {
  dimensions,
  drawDirected,
  type Direction,
  type SceneAssets,
} from './director.js';
import type { RenderVideoInput } from './export.js';

interface Job extends RenderVideoInput {
  direction: Direction;
  assets: SceneAssets;
  audio: AudioBuffer | undefined;
  signal: AbortSignal;
}
type Format = 'mp4' | 'webm';
export async function encode(job: Job) {
  const { direction: d, signal } = job;
  const { width, height } = dimensions(d);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('ساخت بوم ویدیو ممکن نیست.');
  const bitrate = Math.round(
    width * height * [4, 8, 14][d.quality]! * Math.max(1, d.fps / 36),
  );
  const count = d.fps * d.seconds;
  const formats: Format[] = d.format === 'auto' ? ['mp4', 'webm'] : [d.format];
  await document.fonts.ready;
  function paint(index: number) {
    signal.throwIfAborted();
    drawDirected(
      ctx!,
      job.images,
      job.photos,
      (index * 1000) / d.fps,
      canvas,
      job.composition,
      d,
      job.assets,
    );
    job.onProgress?.((index + 1) / count);
  }
  if (!d.classic && typeof VideoEncoder !== 'undefined') {
    const {
      Output,
      Mp4OutputFormat,
      WebMOutputFormat,
      BufferTarget,
      CanvasSource,
      AudioBufferSource,
      canEncodeVideo,
      canEncodeAudio,
    } = await import('mediabunny');
    const profiles = [
      ['mp4', 'avc', 'aac'],
      ['webm', 'vp9', 'opus'],
      ['mp4', 'vp9', 'opus'],
    ] as const;
    for (const [format, codec, sound] of profiles) {
      if (!formats.includes(format)) continue;
      signal.throwIfAborted();
      if (
        !(await canEncodeVideo(codec, {
          width,
          height,
          bitrate,
          frameRate: d.fps,
        }))
      )
        continue;
      if (
        job.audio &&
        !(await canEncodeAudio(sound, {
          sampleRate: 48000,
          numberOfChannels: 2,
          bitrate: 160000,
        }))
      )
        continue;
      const target = new BufferTarget();
      const output = new Output({
        format:
          format === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
        target,
      });
      const video = new CanvasSource(canvas, {
        codec,
        bitrate,
        keyFrameInterval: 2,
      });
      output.addVideoTrack(video, { frameRate: d.fps });
      const audio = job.audio
        ? new AudioBufferSource({ codec: sound, bitrate: 160000 })
        : undefined;
      if (audio) output.addAudioTrack(audio);
      try {
        await output.start();
        if (audio && job.audio) {
          await audio.add(job.audio);
          audio.close();
        }
        for (let i = 0; i < count; i++) {
          paint(i);
          await video.add(i / d.fps, 1 / d.fps);
          if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        video.close();
        await output.finalize();
        signal.throwIfAborted();
        if (!target.buffer?.byteLength) throw new Error('فایل خالی است.');
        return {
          blob: new Blob([target.buffer], { type: 'video/' + format }),
          extension: format,
          engine:
            'WebCodecs · ' +
            codec.toUpperCase() +
            (job.audio ? ' / ' + sound.toUpperCase() : ''),
        };
      } catch {
        await output.cancel().catch(() => undefined);
        signal.throwIfAborted();
        job.onProgress?.(0);
      }
    }
  }
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream)
    throw new Error('این مرورگر از ضبط ویدیو پشتیبانی نمی‌کند.');
  const mime = formats
    .flatMap((f) =>
      f === 'mp4'
        ? ['video/mp4']
        : ['video/webm;codecs=vp9' + (job.audio ? ',opus' : ''), 'video/webm'],
    )
    .find((f) => MediaRecorder.isTypeSupported(f));
  if (!mime)
    throw new Error('این فرمت پشتیبانی نمی‌شود. فرمت خودکار را انتخاب کنید.');
  const stream = canvas.captureStream(d.fps);
  const context = job.audio ? new AudioContext() : undefined;
  const source = context?.createBufferSource();
  let recorder: MediaRecorder | undefined;
  try {
    if (context && source && job.audio) {
      await context.resume();
      const destination = context.createMediaStreamDestination();
      source.buffer = job.audio;
      source.connect(destination);
      destination.stream
        .getAudioTracks()
        .forEach((track) => stream.addTrack(track));
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: bitrate,
    });
    recorder = rec;
    const finished = new Promise<void>((resolve, reject) => {
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => resolve();
      rec.onerror = () => reject(new Error('خطای ضبط ویدیو'));
    });
    void finished.catch(() => undefined);
    paint(0);
    rec.start();
    source?.start();
    const begin = performance.now();
    for (let i = 1; i <= count; i++) {
      await new Promise((r) =>
        setTimeout(
          r,
          Math.max(0, begin + (i * 1000) / d.fps - performance.now()),
        ),
      );
      signal.throwIfAborted();
      if (rec.state === 'inactive' || document.hidden)
        throw new Error('ضبط قطع شد. هنگام ساخت، صفحه را باز نگه دارید.');
      // Drop missed recording slots instead of stretching video past the soundtrack.
      i = Math.max(i, Math.floor(((performance.now() - begin) * d.fps) / 1000));
      if (i < count) paint(i);
    }
    job.onProgress?.(1);
    rec.stop();
    await finished;
    const blob = new Blob(chunks, { type: rec.mimeType || mime });
    if (!blob.size) throw new Error('فایل ویدیو خالی است.');
    return {
      blob,
      extension: mime.startsWith('video/mp4') ? 'mp4' : 'webm',
      engine: 'MediaRecorder',
    };
  } finally {
    if (recorder?.state === 'recording') recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
    await context?.close();
  }
}
export async function checkPlayback(
  blob: Blob,
  signal: AbortSignal,
  d: Direction,
) {
  signal.throwIfAborted();
  const size = dimensions(d);
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () =>
        reject(new Error('ویدیو قابل پخش نیست. فرمت دیگری انتخاب کنید.'));
      const timeout = setTimeout(() => {
        clear();
        fail();
      }, 12000);
      const clear = () => {
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
      };
      const cancel = () => {
        clear();
        reject(signal.reason);
      };
      signal.addEventListener('abort', cancel, { once: true });
      video.onloadeddata = () => {
        clear();
        if (
          video.videoWidth === size.width &&
          video.videoHeight === size.height &&
          (!Number.isFinite(video.duration) ||
            Math.abs(video.duration - d.seconds) <
              Math.max(0.5, d.seconds * 0.05))
        )
          resolve();
        else fail();
      };
      video.onerror = () => {
        clear();
        fail();
      };
      video.muted = true;
      video.preload = 'auto';
      video.src = url;
    });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
