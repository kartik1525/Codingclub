import { randomUUID } from 'node:crypto';
import { buildCloudinaryFolder, getCloudinaryClient } from '../config/cloudinary.js';

export function uploadImageBuffer(
  { buffer, category, accessMode = 'authenticated', nodeEnv = 'development', cloudinaryCfg },
) {
  const client = getCloudinaryClient(cloudinaryCfg);
  const folder = buildCloudinaryFolder(cloudinaryCfg?.rootFolder, nodeEnv, category);
  const publicId = `${folder}/${randomUUID()}`;

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: 'image',
        type: accessMode,
        overwrite: false,
        unique_filename: false,
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      },
    );
    stream.end(buffer);
  });
}

export async function destroyCloudinaryAsset({ publicId, accessMode = 'authenticated', cloudinaryCfg }) {
  if (!publicId) return { result: 'not_found' };
  const client = getCloudinaryClient(cloudinaryCfg);
  return client.uploader.destroy(publicId, {
    resource_type: 'image',
    type: accessMode,
    invalidate: true,
  });
}

export async function setCloudinaryAccessMode({ publicId, fromType, toType, cloudinaryCfg }) {
  if (!publicId || fromType === toType) return null;
  const client = getCloudinaryClient(cloudinaryCfg);
  return client.uploader.rename(publicId, publicId, {
    resource_type: 'image',
    type: fromType,
    to_type: toType,
    overwrite: false,
    invalidate: true,
  });
}

export const mediaStorageProvider = {
  uploadImage: uploadImageBuffer,
  destroyAsset: destroyCloudinaryAsset,
  makeAssetPublic: ({ publicId, cloudinaryCfg }) =>
    setCloudinaryAccessMode({ publicId, fromType: 'authenticated', toType: 'upload', cloudinaryCfg }),
  makeAssetPrivate: ({ publicId, cloudinaryCfg }) =>
    setCloudinaryAccessMode({ publicId, fromType: 'upload', toType: 'authenticated', cloudinaryCfg }),
};
