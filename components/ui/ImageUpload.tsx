"use client";

import React, { useState, useCallback, useRef } from 'react';
import Cropper from 'react-easy-crop';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, Crop, Check } from 'lucide-react';

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  bucket: 'avatars' | 'logos';
  aspectRatio?: number;
  label: string;
}

const getCroppedImg = async (imageSrc: string, pixelCrop: any): Promise<Blob> => {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => (image.onload = resolve));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((file) => {
      if (file) resolve(file);
      else reject(new Error('Canvas is empty'));
    }, 'image/png');
  });
};

export function ImageUpload({ value, onChange, bucket, aspectRatio = 1, label }: ImageUploadProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener('load', () => setImageSrc(reader.result?.toString() || null));
      reader.readAsDataURL(file);
    }
  };

  const onCropComplete = useCallback((croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleUpload = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    try {
      setIsUploading(true);
      const croppedBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      const file = new File([croppedBlob], `upload-${Date.now()}.png`, { type: 'image/png' });

      // Create a FormData payload for the server action or api endpoint
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', bucket);

      const res = await fetch('/api/system/storage', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      onChange(data.url);
      setImageSrc(null); // Close cropper
    } catch (e) {
      console.error(e);
      alert('Failed to upload image. Make sure storage buckets are configured.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">{label}</label>
      
      {!imageSrc ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className="relative group cursor-pointer w-32 h-32 rounded-3xl bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 flex flex-col items-center justify-center overflow-hidden transition-all hover:border-accent-green hover:shadow-[0_0_20px_rgba(0,255,135,0.15)]"
        >
          {value && !value.startsWith('from-') ? (
            <img src={value} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <>
              <Upload className="w-6 h-6 text-brand-fg/40 group-hover:text-accent-green mb-2 transition-colors" />
              <span className="text-xs font-semibold text-brand-fg/50 group-hover:text-accent-green transition-colors">Upload</span>
            </>
          )}
          <input
            type="file"
            ref={fileInputRef}
            onChange={onFileChange}
            accept="image/*"
            className="hidden"
          />
        </div>
      ) : (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0A0A0B] border border-white/10 rounded-3xl p-6 w-[90vw] max-w-lg shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Crop size={18} className="text-accent-green" /> Adjust Image
              </h3>
              <button onClick={() => setImageSrc(null)} className="text-white/50 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="relative w-full h-[300px] bg-black rounded-2xl overflow-hidden mb-6">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={aspectRatio}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            </div>
            
            <div className="space-y-4">
              <input
                type="range"
                value={zoom}
                min={1}
                max={3}
                step={0.1}
                aria-labelledby="Zoom"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-accent-green"
              />
              
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setImageSrc(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="px-6 py-2 bg-accent-green text-black rounded-xl text-sm font-bold shadow-[0_0_15px_rgba(0,255,135,0.3)] hover:scale-105 transition-all flex items-center gap-2"
                >
                  {isUploading ? "Uploading..." : <><Check size={16} /> Confirm</>}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
