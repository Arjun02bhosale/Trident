const { v2: cloudinary } = require('cloudinary');
const env = require('./env');

const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
} else {
  console.warn('[cloudinary] Not configured — PDF uploads will be rejected until CLOUDINARY_* env vars are set.');
}

/**
 * Upload a PDF buffer to Cloudinary as a "raw" resource (raw keeps PDFs downloadable
 * without the image-delivery restrictions Cloudinary applies to PDFs by default).
 */
function uploadPdfBuffer(buffer, { folder, publicId }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'raw', folder, public_id: publicId, overwrite: false },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(buffer);
  });
}

function deleteRawAsset(publicId) {
  return cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
}

module.exports = { cloudinary, isCloudinaryConfigured, uploadPdfBuffer, deleteRawAsset };
