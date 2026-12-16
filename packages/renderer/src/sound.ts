import type { Direction } from './director.js';

export const tracks = [
  'بدون موسیقی',
  'باران شیشه‌ای',
  'مدار شب',
  'قدم‌های آرام',
  'فایل شخصی',
];
// Original procedural scores. One bass note per beat with a decaying kick and a syncopated lead.
function compose(id: number, seconds: number) {
  const rate = 48000;
  const buffer = new AudioBuffer({
    numberOfChannels: 1,
    length: rate * seconds,
    sampleRate: rate,
  });
  const data = buffer.getChannelData(0);
  const bpm = [0, 100, 124, 80][id]!;
  const notes = [
    [0],
    [0, 7, 10, 5, 3, 7, 12, 10],
    [0, 3, 7, 10, 12, 7, 5, 3],
    [7, 10, 14, 12, 5, 9, 12, 10],
  ][id]!;
  const step = 60 / bpm;
  const tau = Math.PI * 2;
  for (let n = 0; n < data.length; n++) {
    const t = n / rate,
      beat = Math.floor(t / step),
      phase = t % step;
    const bass = 110 * 2 ** ([0, -4, -7, -2][Math.floor(beat / 4) % 4]! / 12);
    const lead =
      440 *
      2 **
        (notes[(beat * 2 + Math.floor((phase * 2) / step)) % notes.length]! /
          12);
    const age = phase % (step / 2);
    const envelope =
      Math.min(1, age * 90) *
      Math.exp(-age * 9) *
      (1 - easeOut(age / (step / 2)));
    const kick =
      Math.sin(tau * (52 * phase + 2.6 * (1 - Math.exp(-phase * 40)))) *
      Math.exp(-phase * 16);
    data[n] =
      0.38 * kick +
      0.23 * Math.sin(tau * bass * phase) * Math.sin((Math.PI * phase) / step) +
      0.19 * Math.sin(tau * lead * age) * envelope +
      0.06 * Math.sin(tau * lead * 2 * age) * envelope;
  }
  return buffer;
}
function easeOut(v: number) {
  return Math.max(0, (v - 0.85) / 0.15);
}
export function detectBeats(buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  const slice = Math.round(buffer.sampleRate * 0.02);
  const peaks: number[] = [];
  let previous = 0,
    average = 0;
  for (let i = 0; i < samples.length; i += slice) {
    let energy = 0;
    for (let j = i; j < Math.min(i + slice, samples.length); j++)
      energy += samples[j]! ** 2;
    energy = Math.sqrt(energy / slice);
    if (
      energy > 0.018 &&
      energy > average * 1.35 &&
      energy > previous * 1.18 &&
      i / buffer.sampleRate - (peaks.at(-1) ?? -1) > 0.25
    )
      peaks.push(i / buffer.sampleRate);
    previous = energy;
    average = 0.9 * average + 0.1 * energy;
  }
  return peaks;
}
export async function soundtrack(d: Direction, file?: Blob) {
  if (!d.music) return undefined;
  const ctx = new OfflineAudioContext(2, 48000 * d.seconds, 48000);
  if (d.music === 4 && !file) throw new Error('فایل موسیقی را انتخاب کنید.');
  const source = ctx.createBufferSource();
  const audio =
    d.music === 4
      ? await ctx.decodeAudioData(await file!.arrayBuffer())
      : compose(d.music, d.seconds);
  source.buffer = audio;
  source.loop = d.loop;
  const gain = ctx.createGain();
  source.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(d.fadeIn ? 0 : d.gain, 0);
  gain.gain.linearRampToValueAtTime(d.gain, Math.min(d.seconds / 2, d.fadeIn));
  gain.gain.setValueAtTime(
    d.gain,
    d.seconds - Math.min(d.seconds / 2, d.fadeOut),
  );
  if (d.fadeOut) gain.gain.linearRampToValueAtTime(0, d.seconds);
  const offset = d.music === 4 ? d.offset : 0;
  if (offset >= audio.duration)
    throw new Error('زمان شروع از طول آهنگ بیشتر است.');
  source.loopStart = offset;
  source.start(0, offset);
  const buffer = await ctx.startRendering();
  return { buffer, beats: detectBeats(buffer) };
}
