// ═══════════════════════════════════════════════════════════════
//  Multer Upload Configuration
// ═══════════════════════════════════════════════════════════════

const fs = require('fs');
const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');
const { UPLOADS_DIR } = require('../utils/fileUtils');

// Ensure uploads directory exists at runtime.
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const allowedExtensions = /^\.(jpeg|jpg|png|gif|webp)$/i;
const allowedMimeTypes = /^image\/(jpeg|jpg|png|gif|webp)$/i;

const fileFilter = (req, file, cb) => {
  const extMatch = allowedExtensions.test(path.extname(file.originalname));
  const mimeMatch = allowedMimeTypes.test(file.mimetype);

  if (extMatch && mimeMatch) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only image files (JPEG, PNG, GIF, WebP) are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});

module.exports = upload;
