import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { ApiError } from '../utils/api-response.js';

const MIN_DIMENSION = 16;
const MAX_DIMENSION = 8192;
const MAX_INPUT_PIXELS = 40_000_000;

const FORMAT_MIME = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'avif';
  }

  return null;
}

export function sanitizeFilename(rawName = 'image') {
  const base = path.basename(String(rawName)).replace(/[\u0000-\u001f\u007f/\\]/g, '_').trim();
  return (base || 'image').slice(0, 255);
}

export async function validateAndSanitizeImage(buffer, { maxBytes, declaredMimeType, originalFilename } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'Uploaded image file is empty.');
  }
  if (maxBytes && buffer.length > maxBytes) {
    throw new ApiError(413, 'FILE_TOO_LARGE', `Image exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }

  const detectedFormat = detectImageSignature(buffer);
  if (!detectedFormat) {
    throw new ApiError(415, 'UNSUPPORTED_IMAGE_FORMAT', 'Only valid JPEG, PNG, WebP, and AVIF images are supported.');
  }

  if (declaredMimeType) {
    const normalizedMime = declaredMimeType.toLowerCase().trim();
    const expectedMime = FORMAT_MIME[detectedFormat];
    const isJpgAlias = detectedFormat === 'jpeg' && normalizedMime === 'image/jpg';
    if (normalizedMime !== expectedMime && !isJpgAlias) {
      throw new ApiError(415, 'MIME_MISMATCH', 'File contents do not match the declared image MIME type.');
    }
  }

  let metadata;
  let sanitizedBuffer;
  try {
    const instance = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' });
    metadata = await instance.metadata();

    if (!metadata.width || !metadata.height) {
      throw new Error('Missing image dimensions');
    }
    if (
      metadata.width < MIN_DIMENSION || metadata.height < MIN_DIMENSION ||
      metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION
    ) {
      throw new ApiError(400, 'INVALID_IMAGE_DIMENSIONS', `Image dimensions must be between ${MIN_DIMENSION}px and ${MAX_DIMENSION}px.`);
    }

    // Re-encode with auto-orientation and strip EXIF/GPS/IPTC metadata
    const pipeline = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' }).rotate();
    if (detectedFormat === 'jpeg') {
      pipeline.jpeg({ quality: 88, mozjpeg: true });
    } else if (detectedFormat === 'png') {
      pipeline.png({ compressionLevel: 9 });
    } else if (detectedFormat === 'webp') {
      pipeline.webp({ quality: 86 });
    } else if (detectedFormat === 'avif') {
      pipeline.avif({ quality: 75 });
    }
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    sanitizedBuffer = data;
    metadata = { ...metadata, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'CORRUPTED_IMAGE', 'The uploaded file could not be decoded as a valid image.');
  }

  const checksum = createHash('sha256').update(sanitizedBuffer).digest('hex');

  return {
    buffer: sanitizedBuffer,
    format: detectedFormat,
    mimeType: FORMAT_MIME[detectedFormat],
    width: metadata.width,
    height: metadata.height,
    originalSizeBytes: buffer.length,
    storedSizeBytes: sanitizedBuffer.length,
    checksum,
    originalFilename: sanitizeFilename(originalFilename),
  };
}
