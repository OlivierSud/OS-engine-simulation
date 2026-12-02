import { Mp3Encoder } from '@breezystack/lamejs';

const MP3_FRAME_SIZE = 1152;
const DEFAULT_KBPS = 192;

function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const clamped = Math.min(1, Math.max(-1, input[i]));
    out[i] = Math.round(clamped * 32767);
  }
  return out;
}

/**
 * Encodes normalized Float32 channels (1 or 2) into an MP3 byte buffer via
 * `@breezystack/lamejs`. MP3 adds encoder padding and is intended for preview
 * or sharing rather than gapless game loops.
 */
export function encodeMp3(
  channels: readonly Float32Array[],
  sampleRate: number,
  kbps = DEFAULT_KBPS,
): Uint8Array {
  const numChannels = channels.length;

  if (numChannels !== 1 && numChannels !== 2) {
    throw new Error(`Unsupported MP3 channel count: ${numChannels}`);
  }

  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);
  const left = floatToInt16(channels[0]);
  const right = numChannels === 2 ? floatToInt16(channels[1]) : undefined;
  const chunks: Uint8Array[] = [];

  for (let offset = 0; offset < left.length; offset += MP3_FRAME_SIZE) {
    const leftSlice = left.subarray(offset, offset + MP3_FRAME_SIZE);
    const rightSlice = right?.subarray(offset, offset + MP3_FRAME_SIZE);
    const frame = rightSlice
      ? encoder.encodeBuffer(leftSlice, rightSlice)
      : encoder.encodeBuffer(leftSlice);

    if (frame.length > 0) {
      chunks.push(frame);
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    chunks.push(tail);
  }

  const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Uint8Array(totalBytes);
  let cursor = 0;

  for (const chunk of chunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }

  return result;
}
