import type { Request, Response } from "express";
import VideoJob from "../models/VideoJob.js"; // 👈 .js extension
import { videoQueue } from "../queues/videoQueue.js"; // 👈 .js extension

export const uploadVideo = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No video file uploaded" });
    }

    const { resolution } = req.body;

    if (!["1080p", "2k", "4k"].includes(resolution)) {
      return res
        .status(400)
        .json({ error: "Invalid resolution. Choose 1080p, 2k, or 4k." });
    }

    const newJob = await VideoJob.create({
      originalName: req.file.originalname,
      resolution: resolution,
      inputPath: req.file.path,
    });

    await videoQueue.add("upscale-video", {
      jobId: newJob._id.toString(),
      inputPath: req.file.path,
      resolution: resolution,
    });

    res.status(202).json({
      message: "Video uploaded and queued for processing",
      jobId: newJob._id,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error during upload" });
  }
};

export const getJobStatus = async (req: Request, res: Response) => {
  try {
    const job = await VideoJob.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    res.status(200).json({
      id: job._id,
      status: job.status,
      progress: job.progress,
      downloadUrl: job.status === "completed" ? job.outputPath : null,
      errorMessage: job.errorMessage,
    });
  } catch (error) {
    res.status(500).json({ error: "Error fetching job status" });
  }
};
