const multer = require('multer');
const ApiError = require('../utils/ApiError');

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_FILES_PER_REQUEST = 10;

// Memory storage: files go straight to Cloudinary, never to Render's ephemeral disk.
const uploadPdfs = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES_PER_REQUEST },
  fileFilter: (_req, file, cb) => {
    const isPdf = file.mimetype === 'application/pdf' && /\.pdf$/i.test(file.originalname);
    if (!isPdf) {
      return cb(new ApiError(400, `"${file.originalname}" is not a PDF. Only PDF files can be uploaded.`));
    }
    cb(null, true);
  },
});

module.exports = { uploadPdfs, MAX_FILE_SIZE, MAX_FILES_PER_REQUEST };
