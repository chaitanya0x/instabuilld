import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import { safeHref } from '../lib/safeUrl';

interface MediaFrameProps {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
  fallbackTitle?: string;
}

export function MediaFrame({
  src,
  alt,
  className = '',
  imgClassName = '',
  loading = 'lazy',
  fallbackTitle,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = safeHref(src);

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (!safeSrc || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0e1222] via-[#0a0a10] to-[#07070c] text-zinc-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(37,99,235,0.18),transparent_60%)]" />
        <Film className="relative mb-2 h-6 w-6 text-blue-500/80" aria-hidden="true" />
        {fallbackTitle && (
          <span className="relative max-w-[80%] truncate text-xs font-medium tracking-wide text-zinc-300">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0b0b10] ${className}`}>
      <img
        src={safeSrc}
        alt={alt}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
