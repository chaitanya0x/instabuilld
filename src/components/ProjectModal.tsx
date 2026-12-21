import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Instagram,
  X,
} from 'lucide-react';
import type { ProjectItem } from '../types';
import { formatDisplayDate, safeHref } from '../lib/safeUrl';
import { MediaFrame } from './MediaFrame';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  if (!project) return null;

  const isWebsite = project.category === 'Websites';
  const rawImages = [
    ...(project.thumbnailUrl ? [project.thumbnailUrl] : []),
    ...(project.mediaUrls ?? []),
  ].filter(Boolean);
  const images = Array.from(new Set(rawImages));
  const safeVideo = safeHref(project.videoUrl);
  const safeWebsite = safeHref(project.websiteUrl);
  const safeReel = safeHref(project.reelUrl);
  const currentImage = images[activeIndex] || project.thumbnailUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c12] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
          <div className="min-w-0 text-xs text-zinc-400">
            <span className="font-medium text-blue-400">{project.category}</span>
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDisplayDate(project.date)}</span>
            {project.featured && (
              <>
                <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
                <span className="text-white">Featured</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project preview"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto">
          {/* Primary Media Viewer */}
          <div className="relative bg-[#07070b]">
            {safeVideo && activeIndex === 0 && !(!isWebsite && safeReel) ? (
              <video
                src={safeVideo}
                controls
                playsInline
                poster={safeHref(project.thumbnailUrl) || undefined}
                className="aspect-[16/9] w-full bg-black object-contain"
              />
            ) : (
              <MediaFrame
                src={currentImage}
                alt={project.name}
                fallbackTitle={project.name}
                className="aspect-[16/9] w-full"
              />
            )}

            {images.length > 1 && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between px-4">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                  }
                  aria-label="Previous image"
                  className="pointer-events-auto inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-blue-600"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                  aria-label="Next image"
                  className="pointer-events-auto inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-blue-600"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto border-b border-white/[0.06] px-6 py-3">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition-all ${
                    idx === activeIndex
                      ? 'border-blue-500 ring-1 ring-blue-500'
                      : 'border-white/10 opacity-60 hover:opacity-100'
                  }`}
                >
                  <MediaFrame src={imgUrl} alt={`${project.name} slide ${idx + 1}`} className="h-full w-full" />
                </button>
              ))}
            </div>
          )}

          {/* Project Details */}
          <div className="p-6 md:p-8">
            <h3
              id="project-modal-title"
              className="font-display text-2xl font-semibold tracking-tight text-white md:text-3xl"
            >
              {project.name}
            </h3>

            {project.clientName && (
              <p className="mt-1.5 text-sm text-zinc-400">
                Client: <span className="text-zinc-200">{project.clientName}</span>
              </p>
            )}

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300 md:text-[15px]">
              {project.description}
            </p>

            {(safeWebsite || safeReel) && (
              <div className="mt-7 flex flex-wrap gap-3 border-t border-white/[0.06] pt-6">
                {isWebsite && safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-emerald-interactive inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    Visit Website
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                {!isWebsite && safeReel ? (
                  <a
                    href={safeReel}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-instagram-gradient inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    <Instagram className="h-4 w-4" />
                    Watch Reel on Instagram
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : (
                  safeReel && (
                    <a
                      href={safeReel}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-instagram-gradient inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      <Instagram className="h-4 w-4" />
                      Watch Reel on Instagram
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )
                )}
                {!isWebsite && !safeReel && safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-emerald-interactive inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    Visit Website
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
