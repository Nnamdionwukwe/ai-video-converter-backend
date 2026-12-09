import mongoose, { Schema, Document } from "mongoose";

export interface IVideoJob extends Document {
  originalName: string;
  status: "pending" | "processing" | "completed" | "failed";
  resolution: "1080p" | "2k" | "4k";
  inputPath: string;
  outputPath?: string;
  progress: number; // 0 to 100
  errorMessage?: string;
}

const VideoJobSchema: Schema = new Schema(
  {
    originalName: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },
    resolution: { type: String, enum: ["1080p", "2k", "4k"], required: true },
    inputPath: { type: String, required: true },
    outputPath: { type: String },
    progress: { type: Number, default: 0 },
    errorMessage: { type: String },
  },
  { timestamps: true },
);

export default mongoose.model<IVideoJob>("VideoJob", VideoJobSchema);
