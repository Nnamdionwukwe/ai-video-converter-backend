import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { default as videoRoutes } from "./routes/videoRoutes.js"; // 👈 Fixed default import

dotenv.config();

const app = express();

// Allow all origins for development (we can restrict this later to your Vercel URL)
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST"],
  }),
);
app.use(express.json());

// Serve static files (processed videos)
// Note: Since we are using ES modules, we use process.cwd() instead of __dirname
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use("/api/video", videoRoutes);

const PORT = process.env.PORT || 8000;
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/video_converter";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
    app.listen(PORT, () => {
      console.log(`🚀 Backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err);
  });
