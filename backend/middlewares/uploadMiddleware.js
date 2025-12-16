const multer = require('multer');
const path = require('path');
const fs = require('fs');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const allowedTypes = /jpeg|jpg|png|webp/;

const folderMap = {
  profilePicture: 'uploads/profile',
  profileImage: 'uploads/profile',
  profile_image: 'uploads/profile', // Support for profile_image field name
  restaurantImage: 'uploads/restaurants',
  menuImage: 'uploads/menu',
  image: 'uploads/menu',
};

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = folderMap[file.fieldname] || 'uploads/misc';
    const destinationPath = path.join(__dirname, '..', folder);
    ensureDir(destinationPath);
    file.customDestination = folder; // keep relative folder for public URLs
    cb(null, destinationPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    file.customFilename = uniqueName;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimetype = file.mimetype.toLowerCase();

  if (allowedTypes.test(ext) && allowedTypes.test(mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPG, JPEG, PNG, WEBP files are allowed'));
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
});

const getPublicUrl = (req, file) => {
  if (!file) return null;
  const relativePath = path
    .join(file.customDestination || 'uploads', file.customFilename || file.filename)
    .replace(/\\/g, '/');
  return `${req.protocol}://${req.get('host')}/${relativePath}`;
};

module.exports = {
  upload,
  getPublicUrl,
  ensureDir,
};

