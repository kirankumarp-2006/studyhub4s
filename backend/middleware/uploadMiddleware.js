import multer from 'multer';
import path from 'path';

const storage = multer.memoryStorage();

const badUploadError = (message) => {
  const err = new Error(message);
  err.status = 400;
  return err;
};

// Map extensions to canonical MIME types accepted by Supabase Storage buckets
const EXT_TO_CANONICAL_MIME = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.zip': 'application/zip',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
  'application/x-zip-compressed': 'application/zip',
  'application/x-zip': 'application/zip',
  'text/x-markdown': 'text/markdown',
  'application/csv': 'text/csv',
  'application/x-csv': 'text/csv',
  'text/comma-separated-values': 'text/csv',
  'application/vnd.msexcel': 'application/vnd.ms-excel'
};

/**
 * Resolve a canonical MIME type accepted by Supabase Storage even when
 * Windows/mobile browsers send aliases or application/octet-stream.
 */
export const resolveCanonicalMimeType = (fileName = '', rawMime = '') => {
  const ext = path.extname(fileName).toLowerCase();
  const normalized = String(rawMime || '').trim().toLowerCase().split(';')[0];
  if (MIME_ALIASES[normalized]) return MIME_ALIASES[normalized];
  if (!normalized || normalized === 'application/octet-stream') {
    return EXT_TO_CANONICAL_MIME[ext] || 'application/octet-stream';
  }
  return EXT_TO_CANONICAL_MIME[ext] && !Object.values(EXT_TO_CANONICAL_MIME).includes(normalized)
    ? EXT_TO_CANONICAL_MIME[ext]
    : normalized;
};

// Strict image filter for Gallery & Avatar uploads (allows mobile empty/jpg alias MIME when ext is valid)
const imageFileFilter = (req, file, cb) => {
  const allowedExt = /\.(jpe?g|png|webp)$/i;
  const allowedMime = /^(image\/(jpeg|jpg|png|webp)|application\/octet-stream|)$/i;
  const extOk = allowedExt.test(path.extname(file.originalname || ''));
  const mimeOk = allowedMime.test(String(file.mimetype || '').trim().toLowerCase());

  if (extOk && mimeOk) {
    return cb(null, true);
  }
  return cb(badUploadError('Only JPG, JPEG, PNG, and WebP images are allowed.'));
};

// Broad academic document filter for secure file sharing & document manager
const ALLOWED_ACADEMIC_EXT = /\.(pdf|docx?|pptx?|xlsx?|csv|txt|md|zip|jpe?g|png|webp)$/i;
const ALLOWED_ACADEMIC_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.msexcel',
  'text/plain',
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/x-csv',
  'text/markdown',
  'text/x-markdown',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-zip',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

const academicFileFilter = (req, file, cb) => {
  const extOk = ALLOWED_ACADEMIC_EXT.test(path.extname(file.originalname || ''));
  const rawMime = String(file.mimetype || '').trim().toLowerCase();
  const mimeOk =
    ALLOWED_ACADEMIC_MIMES.has(rawMime) ||
    rawMime === 'application/octet-stream' ||
    rawMime === '';

  if (extOk && mimeOk) {
    return cb(null, true);
  }
  return cb(
    badUploadError(
      'Unsupported file type. Allowed: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, CSV, TXT, MD, ZIP, JPG, PNG, WebP.'
    )
  );
};

export const sanitizeFileName = (name = 'file') => {
  const base = path.basename(name);
  return base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 140);
};

export const inferFileType = (fileName = '', mimeType = '') => {
  const ext = path.extname(fileName).toLowerCase().replace('.', '');
  if (['pdf'].includes(ext) || mimeType === 'application/pdf') return 'pdf';
  if (['doc', 'docx'].includes(ext)) return 'doc';
  if (['ppt', 'pptx'].includes(ext)) return 'ppt';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet';
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext) || mimeType.startsWith('image/')) return 'image';
  if (['zip'].includes(ext)) return 'zip';
  if (['txt', 'md'].includes(ext)) return 'text';
  return ext || 'file';
};

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB for gallery images
  fileFilter: imageFileFilter
});

export const uploadAvatar = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max for profile pictures
  fileFilter: imageFileFilter
});

/**
 * Inspect actual binary magic bytes to confirm the file really is JPEG, PNG, or WebP.
 * Prevents spoofed file extensions or corrupted/malicious payloads.
 */
export const detectImageMimeFromBytes = (buffer) => {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: "RIFF"...."WEBP"
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
};

export const uploadAcademic = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB for academic files
  fileFilter: academicFileFilter
});
