export interface WavEncodeOptions {
  sampleRate: number;
  bitDepth: 16 | 24;
  includeLoopMetadata?: boolean;
  seed?: number;
}

export interface WavLoopInfo {
  cuePointId: number;
  type: number;
  start: number;
  end: number;
  fraction: number;
  playCount: number;
}

export interface ParsedWavSummary {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  sampleCount: number;
  chunkIds: string[];
  smplLoop: WavLoopInfo | null;
  cuePositions: number[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function createRng(seed: number): () => number {
  let state = (seed | 0) || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 4294967296);
  };
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function readAscii(view: DataView, offset: number, length: number): string {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += String.fromCharCode(view.getUint8(offset + i));
  }
  return result;
}

/**
 * Encodes normalized Float32 channels (`[-1, 1]`) as a RIFF/WAVE PCM buffer
 * (16-bit with deterministic TPDF dithering or 24-bit signed little-endian),
 * optionally including `smpl` and `cue ` loop metadata chunks.
 */
export function encodeWav(
  channels: readonly Float32Array[],
  options: WavEncodeOptions,
): Uint8Array {
  const numChannels = channels.length;

  if (numChannels !== 1 && numChannels !== 2) {
    throw new Error(`Unsupported channel count: ${numChannels}`);
  }

  const sampleCount = channels[0].length;
  for (const channel of channels) {
    if (channel.length !== sampleCount) {
      throw new Error('All WAV channels must have identical sample counts.');
    }
  }

  const bytesPerSample = options.bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = options.sampleRate * blockAlign;
  const dataSize = sampleCount * blockAlign;
  const includeLoop = options.includeLoopMetadata ?? true;
  const smplPayloadSize = 36 + 24;
  const cuePayloadSize = 4 + 24;

  const totalSize =
    12 + // RIFF header
    8 +
    16 + // fmt chunk
    8 +
    dataSize + // data chunk
    (includeLoop ? 8 + smplPayloadSize + 8 + cuePayloadSize : 0);

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  let offset = 0;
  writeAscii(view, offset, 'RIFF');
  offset += 4;
  view.setUint32(offset, totalSize - 8, true);
  offset += 4;
  writeAscii(view, offset, 'WAVE');
  offset += 4;

  // fmt chunk
  writeAscii(view, offset, 'fmt ');
  offset += 4;
  view.setUint32(offset, 16, true);
  offset += 4;
  view.setUint16(offset, 1, true); // PCM
  offset += 2;
  view.setUint16(offset, numChannels, true);
  offset += 2;
  view.setUint32(offset, options.sampleRate, true);
  offset += 4;
  view.setUint32(offset, byteRate, true);
  offset += 4;
  view.setUint16(offset, blockAlign, true);
  offset += 2;
  view.setUint16(offset, options.bitDepth, true);
  offset += 2;

  // data chunk
  writeAscii(view, offset, 'data');
  offset += 4;
  view.setUint32(offset, dataSize, true);
  offset += 4;

  const nextRandom = createRng(options.seed ?? 0x9e3779b9);

  if (options.bitDepth === 16) {
    for (let i = 0; i < sampleCount; i += 1) {
      for (let ch = 0; ch < numChannels; ch += 1) {
        const dither = (nextRandom() - nextRandom()) / 32768;
        const scaled = Math.round((channels[ch][i] + dither) * 32767);
        view.setInt16(offset, clamp(scaled, -32768, 32767), true);
        offset += 2;
      }
    }
  } else {
    for (let i = 0; i < sampleCount; i += 1) {
      for (let ch = 0; ch < numChannels; ch += 1) {
        const scaled = Math.round(clamp(channels[ch][i], -1, 1) * 8388607);
        const clamped = clamp(scaled, -8388608, 8388607);
        view.setUint8(offset, clamped & 0xff);
        view.setUint8(offset + 1, (clamped >> 8) & 0xff);
        view.setUint8(offset + 2, (clamped >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  if (includeLoop) {
    // smpl chunk
    writeAscii(view, offset, 'smpl');
    offset += 4;
    view.setUint32(offset, smplPayloadSize, true);
    offset += 4;
    view.setUint32(offset, 0, true); // manufacturer
    offset += 4;
    view.setUint32(offset, 0, true); // product
    offset += 4;
    view.setUint32(offset, Math.round(1_000_000_000 / options.sampleRate), true);
    offset += 4;
    view.setUint32(offset, 60, true); // MIDI unity note
    offset += 4;
    view.setUint32(offset, 0, true); // MIDI pitch fraction
    offset += 4;
    view.setUint32(offset, 0, true); // SMPTE format
    offset += 4;
    view.setUint32(offset, 0, true); // SMPTE offset
    offset += 4;
    view.setUint32(offset, 1, true); // numSampleLoops
    offset += 4;
    view.setUint32(offset, 0, true); // samplerData
    offset += 4;

    // SampleLoop record
    view.setUint32(offset, 1, true); // cuePointID
    offset += 4;
    view.setUint32(offset, 0, true); // type: forward loop
    offset += 4;
    view.setUint32(offset, 0, true); // start
    offset += 4;
    view.setUint32(offset, Math.max(0, sampleCount - 1), true); // end
    offset += 4;
    view.setUint32(offset, 0, true); // fraction
    offset += 4;
    view.setUint32(offset, 0, true); // playCount: infinite
    offset += 4;

    // cue chunk
    writeAscii(view, offset, 'cue ');
    offset += 4;
    view.setUint32(offset, cuePayloadSize, true);
    offset += 4;
    view.setUint32(offset, 1, true); // numCuePoints
    offset += 4;
    view.setUint32(offset, 1, true); // cuePointID
    offset += 4;
    view.setUint32(offset, 0, true); // position
    offset += 4;
    writeAscii(view, offset, 'data');
    offset += 4;
    view.setUint32(offset, 0, true); // chunkStart
    offset += 4;
    view.setUint32(offset, 0, true); // blockStart
    offset += 4;
    view.setUint32(offset, 0, true); // sampleOffset
  }

  return bytes;
}

/**
 * Parses a RIFF/WAVE binary buffer and returns structural metadata for testing.
 */
export function parseWavSummary(bytes: Uint8Array): ParsedWavSummary {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    throw new Error('Invalid RIFF/WAVE header');
  }

  const chunkIds: string[] = [];
  let sampleRate = 0;
  let channels = 0;
  let bitDepth = 0;
  let sampleCount = 0;
  let smplLoop: WavLoopInfo | null = null;
  const cuePositions: number[] = [];

  let offset = 12;
  while (offset + 8 <= bytes.byteLength) {
    const id = readAscii(view, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    chunkIds.push(id);

    if (id === 'fmt ') {
      channels = view.getUint16(payload + 2, true);
      sampleRate = view.getUint32(payload + 4, true);
      bitDepth = view.getUint16(payload + 14, true);
    } else if (id === 'data' && channels > 0 && bitDepth > 0) {
      sampleCount = size / (channels * (bitDepth / 8));
    } else if (id === 'smpl') {
      const loopCount = view.getUint32(payload + 28, true);
      if (loopCount > 0) {
        const loopOffset = payload + 36;
        smplLoop = {
          cuePointId: view.getUint32(loopOffset, true),
          type: view.getUint32(loopOffset + 4, true),
          start: view.getUint32(loopOffset + 8, true),
          end: view.getUint32(loopOffset + 12, true),
          fraction: view.getUint32(loopOffset + 16, true),
          playCount: view.getUint32(loopOffset + 20, true),
        };
      }
    } else if (id === 'cue ') {
      const count = view.getUint32(payload, true);
      for (let i = 0; i < count; i += 1) {
        cuePositions.push(view.getUint32(payload + 4 + i * 24 + 4, true));
      }
    }

    offset = payload + size + (size % 2);
  }

  return {
    sampleRate,
    channels,
    bitDepth,
    sampleCount,
    chunkIds,
    smplLoop,
    cuePositions,
  };
}
