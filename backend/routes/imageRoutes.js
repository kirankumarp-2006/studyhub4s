import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getImages, uploadImage, toggleFavorite, deleteImage } from '../controllers/imageController.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', getImages);
router.post('/', upload.single('image'), uploadImage);
router.put('/:id/favorite', toggleFavorite);
router.delete('/:id', deleteImage);

export default router;
