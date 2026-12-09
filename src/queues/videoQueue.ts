import { Queue, Worker, Job } from "bullmq";
import IORedis from "ioredis";
import ffmpeg from "fluent-ffmpeg";
import path from "path";
import VideoJob from "../models/VideoJob";

// ==========================================
// FFmpeg Configuration (Environment Aware)
// ==========================================
// Locally (Mac): FFMPEG_PATH=/opt/homebrew/bin/ffmpeg
// Production (Coolify Alpine Linux): FFMPEG_PATH=/usr/bin/ffmpeg
if (process.env.FFMPEG_PATH) {
  ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH);
  // ffprobe usually sits in the same directory as ffmpeg
  ffmpeg.setFfprobePath(process.env.FFMPEG_PATH.replace("ffmpeg", "ffprobe"));
}

// ==========================================
// Redis Connection
// ==========================================
const connection = new IORedis(
  process.env.REDIS_URL || "redis://127.0.0.1:6379",
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: false, // Required for BullMQ
  },
);

// 1. Create the Queue
export const videoQueue = new Queue("video-processing", { connection });

// 2. Create the Worker that processes jobs
export const videoWorker = new Worker(
  "video-processing",
  async (job: Job) => {
    const { jobId, inputPath, resolution } = job.data;

    // Update DB status to processing
    await VideoJob.findByIdAndUpdate(jobId, { status: "processing" });

    const outputFilename = `processed-${jobId}.mp4`;
    // Resolve path to the root 'uploads' folder
    const outputPath = path.join(__dirname, `../../uploads/${outputFilename}`);

    // Map resolution to FFmpeg scale parameters
    // Note: '-2' ensures the width is divisible by 2 (required by H.264)
    let scale = "1920:-2";
    if (resolution === "2k") scale = "2560:-2";
    if (resolution === "4k") scale = "3840:-2";

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        // 🚨 NOTE: In the future, we will replace this FFmpeg scale
        // with actual AI frame extraction and upscaling here.
        .outputOptions([
          "-vf",
          `scale=${scale}:flags=lanczos`,
          "-c:v",
          "libx264",
          "-preset",
          "fast", // Changed to 'fast' so it doesn't take forever on CPU servers
          "-crf",
          "18", // High quality output
          "-c:a",
          "aac",
          "-b:a",
          "192k",
        ])
        .on("progress", async (progress) => {
          const percent = Math.round(progress.percent || 0);

          // Update DB and Queue progress
          await VideoJob.findByIdAndUpdate(jobId, { progress: percent });
          await job.updateProgress(percent);
        })
        .on("end", async () => {
          await VideoJob.findByIdAndUpdate(jobId, {
            status: "completed",
            outputPath: `/uploads/${outputFilename}`,
            progress: 100,
          });
          resolve("Success");
        })
        .on("error", async (err) => {
          console.error(`[Worker Error] Job ${jobId} failed:`, err.message);
          await VideoJob.findByIdAndUpdate(jobId, {
            status: "failed",
            errorMessage: err.message,
          });
          reject(err);
        })
        .save(outputPath);
    });
  },
  {
    connection,
    concurrency: 1, // Process one video at a time to prevent CPU/RAM overload
  },
);
