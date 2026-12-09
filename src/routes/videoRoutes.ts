import { Router } from "express";
import multer from "multer";
import { uploadVideo, getJobStatus } from "../controllers/videoController.js"; // 👈 .js extension

const router = Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

router.post("/upload", upload.single("video"), uploadVideo);
router.get("/status/:id", getJobStatus);

export default router; // 👈 This is a default export
