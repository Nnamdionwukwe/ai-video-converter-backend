import { Router } from "express";
import multer from "multer";
import { uploadVideo, getJobStatus } from "../controllers/videoController";

const router = Router();

// Configure Multer for handling the file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

// Limit uploads to 500MB for now
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

router.post("/upload", upload.single("video"), uploadVideo);
router.get("/status/:id", getJobStatus);

export default router;
