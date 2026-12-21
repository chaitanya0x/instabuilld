import { useMemo, useState } from 'react';
import { ArrowUpRight, ExternalLink, Instagram, Play, Search } from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  type ProjectCategory,
  type ProjectItem,
} from '../types';
import { formatDisplayDate, safeHref } from '../lib/safeUrl';
import { MediaFrame } from './MediaFrame';
import { Reveal } from './Reveal';

interface PortfolioSectionProps {
  projects: ProjectItem[];
  onOpenProject: (project: ProjectItem) => void;
}

type SortMode = 'featured' | 'latest' | 'oldest';
const PAGE_SIZE = 6;

export function PortfolioSection({ projects, onOpenProject }: PortfolioSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'All' | ProjectCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((project) => {
      if (activeCategory !== 'All' && project.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        project.name.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        (project.clientName || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'featured') {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'oldest') {
        return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      }
      return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    });
  }, [projects, activeCategory, searchQuery, sortBy]);

  const displayed = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const filterTabs: Array<'All' | ProjectCategory> = ['All', ...PROJECT_CATEGORIES];

  return (
    <section id="work" className="border-b border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-[0.14em] text-blue-400">
                Previous Projects
              </p>
              <h2
                className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Recent reels, campaigns, and business websites.
              </h2>
            </div>
            <p className="tabular-nums text-xs text-zinc-400">
              Showing {displayed.length} of {filtered.length} projects
            </p>
          </div>
        </Reveal>

        {/* Controls toolbar */}
        <div className="mt-10 flex flex-col gap-4 border-b border-white/[0.07] pb-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Interactive category filter dock */}
          <div
            className="dock-shell flex flex-wrap items-center gap-1 rounded-full p-1.5"
            role="tablist"
            aria-label="Filter projects by category"
          >
            {filterTabs.map((cat) => {
              const active = activeCategory === cat;
              const activeStyles: Record<string, string> = {
                All: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-950/60',
                Reels: 'bg-gradient-to-r from-fuchsia-600 to-pink-500 text-white shadow-md shadow-pink-950/60',
                Websites: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-[#031f16] shadow-md shadow-emerald-950/60',
                Branding: 'bg-gradient-to-r from-amber-500 to-orange-500 text-[#1c1002] shadow-md shadow-amber-950/60',
                Advertisement: 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-950/60',
                Restaurant: 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-md shadow-rose-950/60',
                Product: 'bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-950/60',
              };
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveCategory(cat);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`dock-item cursor-pointer whitespace-nowrap shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    active
                      ? activeStyles[cat] || activeStyles.All
                      : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Search & Sort */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Search projects..."
                aria-label="Search projects by name"
                className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#0c0c12] pl-9 pr-3 text-sm text-white placeholder-zinc-500 transition-colors focus:border-blue-500 focus:outline-none sm:w-56"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              aria-label="Sort projects"
              className="h-10 cursor-pointer rounded-lg border border-white/[0.09] bg-[#0c0c12] px-3 text-sm text-white transition-colors focus:border-blue-500 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="latest">Sort: Latest</option>
              <option value="oldest">Sort: Oldest</option>
            </select>
          </div>
        </div>

        {/* Projects Grid */}
        {projects.length === 0 ? (
          <div className="mt-14 rounded-2xl border border-white/[0.08] bg-[#0b0b10] px-6 py-16 text-center">
            <p className="text-base font-medium text-white">No projects published yet.</p>
            <p className="mt-1 text-sm text-zinc-400">
              New reels and websites will appear here as soon as they are added.
            </p>
          </div>
        ) : displayed.length === 0 ? (
          <div className="mt-14 rounded-2xl border border-white/[0.08] bg-[#0b0b10] px-6 py-16 text-center">
            <p className="text-base font-medium text-white">No projects match this filter.</p>
            <p className="mt-1 text-sm text-zinc-400">
              Try a different category or clear your search query.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                setSearchQuery('');
              }}
              className="mt-5 cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div
            className={`mt-10 grid grid-cols-1 gap-6 ${
              displayed.length <= 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {displayed.map((project, idx) => {
              const isWebsite = project.category === 'Websites';
              const thumbSrc = project.thumbnailUrl || project.mediaUrls?.[0];
              const safeWebsite = safeHref(project.websiteUrl);
              const safeReel = safeHref(project.reelUrl);
              return (
                <Reveal key={project.id} delayMs={(idx % 3) * 60}>
                  <article
                    onClick={() => onOpenProject(project)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenProject(project);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`View project ${project.name}`}
                    className="card-interactive group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0b0b14] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                  >
                    <div className="relative overflow-hidden">
                      <MediaFrame
                        src={thumbSrc}
                        alt={project.name}
                        fallbackTitle={project.name}
                        className="aspect-[4/3] w-full"
                        imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      {!isWebsite && !safeReel && project.videoUrl && (
                        <div className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md">
                          <Play className="h-3.5 w-3.5 fill-white" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span className="font-medium text-blue-400">{project.category}</span>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span className="tabular-nums">{formatDisplayDate(project.date)}</span>
                          {project.featured && (
                            <>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                              <span className="text-zinc-200">Featured</span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display mt-2 text-lg font-semibold tracking-tight text-white transition-colors group-hover:text-blue-300">
                          {project.name}
                        </h3>

                        {isWebsite && (
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-400">
                            {project.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-xs font-semibold">
                        {!isWebsite && safeReel ? (
                          <a
                            href={safeReel}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="btn-instagram-gradient inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                          >
                            <Instagram className="h-4 w-4" aria-hidden="true" />
                            Watch Reel on Instagram
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-white">
                              View Project
                              <ArrowUpRight className="h-3.5 w-3.5 text-blue-400 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                            </span>

                            <div className="flex items-center gap-3">
                              {safeWebsite && (
                                <a
                                  href={safeWebsite}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-emerald-400 transition-colors hover:text-emerald-300"
                                >
                                  Website
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              )}
                              {safeReel && (
                                <a
                                  href={safeReel}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-pink-400 transition-colors hover:text-pink-300"
                                >
                                  <Instagram className="h-3 w-3" aria-hidden="true" />
                                  Reel
                                </a>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}

        {hasMore && (
          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="inline-flex min-h-[44px] cursor-pointer items-center whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.03] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:border-blue-500/50 hover:bg-blue-600/10"
            >
              Load More Projects ({filtered.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
