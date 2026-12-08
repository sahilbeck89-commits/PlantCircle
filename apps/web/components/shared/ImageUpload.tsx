"use client";

import React, { useState } from "react";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { uploadImage } from "@/lib/data";

interface ImageUploadProps {
  bucket: "avatars" | "plant-images" | "group-covers" | "community-posts";
  label?: string;
  onUploaded: (publicUrl: string) => void;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ImageUpload({
  bucket,
  label = "Upload image",
  onUploaded,
}: ImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxMb = bucket === "avatars" ? 5 : 10;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG, or WebP images are supported.");
      return;
    }

    if (file.size > maxMb * 1024 * 1024) {
      setError(`Image must be smaller than ${maxMb} MB.`);
      return;
    }

    setIsUploading(true);
    try {
      const res = await uploadImage(bucket, file);
      setUploadedName(file.name);
      onUploaded(res.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="inline-flex items-center gap-2 rounded-[12px] border border-[#D2D8C8] bg-white px-3.5 py-2 text-xs font-medium text-[#26352B] hover:bg-[#F7F8F2] cursor-pointer">
        <Upload className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
        <span>{isUploading ? "Uploading..." : label}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={isUploading}
          className="sr-only"
        />
      </label>

      {uploadedName && (
        <p className="inline-flex items-center gap-1.5 text-xs text-[#245C43] ml-2">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Uploaded {uploadedName}
        </p>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-[#9A4026]" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

