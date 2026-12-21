import { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';

interface MediaUploaderProps {
  token: string;
  accept: 'image' | 'video' | 'image/*';
  label: string;
  multiple?: boolean;
  onUploaded: (urls: string[]) => void;
  className?: string;
}

// Keep preview images comfortably under Firestore's 1 MB document limit & 450,000 char rule cap
const MAX_DATA_URL_LENGTH = 420_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(`Could not read ${file.name}.`));
      }
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('This image format could not be decoded. Please use JPG, PNG, or WebP.'));
    img.src = src;
  });
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);

  // Preserve animated GIFs directly if within cloud size limit
  if (file.type === 'image/gif' && rawDataUrl.length <= MAX_DATA_URL_LENGTH) {
    return rawDataUrl;
  }

  const img = await loadImageElement(rawDataUrl);
  const attempts: Array<{ maxDim: number; quality: number; type: 'image/webp' | 'image/jpeg' }> = [
    { maxDim: 1024, quality: 0.78, type: 'image/webp' },
    { maxDim: 960, quality: 0.74, type: 'image/jpeg' },
    { maxDim: 800, quality: 0.68, type: 'image/jpeg' },
    { maxDim: 640, quality: 0.6, type: 'image/jpeg' },
    { maxDim: 480, quality: 0.54, type: 'image/jpeg' },
  ];

  for (const attempt of attempts) {
    const scale = Math.min(
      1,
      attempt.maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(img, 0, 0, width, height);
    const encoded = canvas.toDataURL(attempt.type, attempt.quality);
    if (
      /^data:image\/(?:jpeg|png|webp);base64,/.test(encoded) &&
      encoded.length <= MAX_DATA_URL_LENGTH
    ) {
      return encoded;
    }
  }

  if (
    /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/.test(rawDataUrl) &&
    rawDataUrl.length <= MAX_DATA_URL_LENGTH
  ) {
    return rawDataUrl;
  }

  throw new Error('Image is too large for cloud storage. Please pick a smaller JPG, PNG, or WebP image.');
}

export function MediaUploader({
  token,
  accept,
  label,
  multiple = false,
  onUploaded,
  className = '',
}: MediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const isVideo = accept === 'video';
  const acceptAttr = isVideo ? 'video/mp4,video/webm,video/quicktime' : 'image/*';

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setUploading(true);
    try {
      const files = Array.from(fileList);
      const uploadedUrls: string[] = [];

      for (const file of files) {
        if (!isVideo) {
          const dataUrl = await compressImageToDataUrl(file);
          uploadedUrls.push(dataUrl);
          continue;
        }

        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': file.type || 'application/octet-stream',
          },
          body: file,
        });
        const json = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !json.url) {
          throw new Error(json.error || `Failed to upload ${file.name}.`);
        }
        uploadedUrls.push(json.url);
      }

      onUploaded(uploadedUrls);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-blue-500/60 hover:bg-blue-600/15 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" aria-hidden="true" />
        ) : (
          <Upload className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
        )}
        <span>{uploading ? 'Processing...' : label}</span>
      </button>
      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
    </div>
  );
}
