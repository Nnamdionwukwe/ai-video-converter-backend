import { Queue, Worker } from "bullmq";
import type { Job } from "bullmq";
import IORedis from "ioredis";
import ffmpeg from "fluent-ffmpeg";
import path from "path";
import VideoJob from "../models/VideoJob.js"; // 👈 .js extension

// FFmpeg Configuration
if (process.env.FFMPEG_PATH) {
  ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH);
  ffmpeg.setFfprobePath(process.env.FFMPEG_PATH.replace("ffmpeg", "ffprobe"));
}

// 👈 Cast IORedis to any to bypass TypeScript ES module construct error
const RedisClient = IORedis as any;
const connection = new RedisClient(
  process.env.REDIS_URL || "redis://127.0.0.1:6379",
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  },
);

export const videoQueue = new Queue("video-processing", { connection });

export const videoWorker = new Worker(
  "video-processing",
  async (job: Job) => {
    const { jobId, inputPath, resolution } = job.data;

    await VideoJob.findByIdAndUpdate(jobId, { status: "processing" });

    const outputFilename = `processed-${jobId}.mp4`;

    // 👈 __dirname doesn't exist in ES modules, use process.cwd()
    const outputPath = path.join(process.cwd(), "uploads", outputFilename);

    let scale = "1920:-2";
    if (resolution === "2k") scale = "2560:-2";
    if (resolution === "4k") scale = "3840:-2";

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          "-vf",
          `scale=${scale}:flags=lanczos`,
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "18",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
        ])
        .on("progress", async (progress) => {
          const percent = Math.round(progress.percent || 0);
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
    concurrency: 1,
  },
);
