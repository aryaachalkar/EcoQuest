const fs = require('fs');
const path = require('path');

const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');

/**
 * Safely deletes an uploaded file inside backend/uploads when a request fails
 * after Multer has already written the file to disk.
 */
function removeUploadedFile(file) {
  if (!file || !file.path) return;

  const resolvedPath = path.resolve(file.path);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    return;
  }

  fs.unlink(resolvedPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to clean up uploaded file:', err.message);
    }
  });
}

/**
 * Safely deletes an uploaded file referenced by a `/uploads/...` URL inside
 * backend/uploads. Rejects path traversal, backslashes, null bytes, and
 * non-upload URLs. Ignores missing files (ENOENT).
 *
 * Returns `true` if a file was deleted, `false` otherwise.
 */
async function removeUploadedFileByUrl(proofImageUrl) {
  if (typeof proofImageUrl !== 'string' || !proofImageUrl.startsWith('/uploads/')) {
    return false;
  }

  const rawRelative = proofImageUrl.slice('/uploads/'.length);
  if (!rawRelative || rawRelative.includes('\0') || rawRelative.includes('\\')) {
    return false;
  }

  let decodedRelative;
  try {
    decodedRelative = decodeURIComponent(rawRelative);
  } catch {
    return false;
  }

  if (
    !decodedRelative ||
    decodedRelative.includes('\0') ||
    decodedRelative.includes('\\') ||
    decodedRelative.includes('?') ||
    decodedRelative.includes('#')
  ) {
    return false;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, decodedRelative);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    return false;
  }

  try {
    await fs.promises.unlink(resolvedPath);
    return true;
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return false;
    }
    console.error('Failed to clean up uploaded file by URL:', err.message);
    return false;
  }
}

module.exports = { removeUploadedFile, removeUploadedFileByUrl, UPLOADS_DIR };
