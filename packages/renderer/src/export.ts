import {
  drawComposition,
  VIDEO_OUTPUT,
  type CompositionInput,
  type SceneImage,
} from './index.js';

export interface RenderVideoInput {
  images: readonly HTMLImageElement[];
  photos: readonly SceneImage[];
  composition: CompositionInput;
  onProgress?: (progress: number) => void;
}

function preferredMime() {
  const options = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mime: 'video/mp4', extension: 'mp4' },
    { mime: 'video/webm;codecs=vp9', extension: 'webm' },
    { mime: 'video/webm;codecs=vp8', extension: 'webm' },
    { mime: 'video/webm', extension: 'webm' },
  ];
  for (const option of options) {
    if (
      typeof MediaRecorder === 'undefined' ||
      MediaRecorder.isTypeSupported(option.mime)
    )
      return option;
  }
  throw new Error('این مرورگر ساخت فایل ویدیو را پشتیبانی نمی‌کند.');
}

export async function renderVideo({
  images,
  photos,
  composition,
  onProgress,
}: RenderVideoInput): Promise<{ blob: Blob; extension: string }> {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined')
    throw new Error('ساخت ویدیو در این مرورگر در دسترس نیست.');
  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_OUTPUT.width;
  canvas.height = VIDEO_OUTPUT.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('بستر رسم ویدیو آماده نشد.');
  const trackStream = canvas.captureStream(0);
  const track =
    trackStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  const option = preferredMime();
  const recorder = new MediaRecorder(trackStream, {
    mimeType: option.mime,
    videoBitsPerSecond: 8_000_000,
  });
  const chunks: Blob[] = [];
  const result = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () =>
      reject(new Error('ساخت فایل ویدیو با خطا متوقف شد.'));
    recorder.onstop = () =>
      resolve(new Blob(chunks, { type: recorder.mimeType || option.mime }));
  });
  void result.catch(() => undefined);
  try {
    await document.fonts.ready;
    recorder.start();
    const startedAt = performance.now();
    const frameDuration = 1000 / VIDEO_OUTPUT.framesPerSecond;
    const frameCount =
      (VIDEO_OUTPUT.durationMs / 1000) * VIDEO_OUTPUT.framesPerSecond;
    for (let frame = 0; frame < frameCount; frame += 1) {
      const time = frame * frameDuration;
      drawComposition(context, images, photos, time, canvas, composition);
      track.requestFrame();
      onProgress?.((frame + 1) / frameCount);
      await new Promise<void>((resolve) =>
        setTimeout(
          resolve,
          Math.max(0, startedAt + time + frameDuration - performance.now()),
        ),
      );
    }
    recorder.stop();
    const blob = await result;
    if (!blob.size) throw new Error('فایل ویدیو خالی است.');
    return { blob, extension: option.extension };
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    trackStream.getTracks().forEach((item) => item.stop());
  }
}
