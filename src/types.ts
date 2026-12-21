export interface HeroStat {
  value: string;
  label: string;
}

export interface HeroContent {
  kicker: string;
  headline: string;
  subheading: string;
  heroImage: string;
  stats: HeroStat[];
}

export interface ServiceItem {
  id: string;
  order: number;
  title: string;
  summary: string;
  idealFor: string[];
  features: string[];
  icon: 'film' | 'globe' | 'sparkles' | 'megaphone' | 'palette' | 'camera';
}

export interface PricingPlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  unitLabel: string;
  description: string;
  features: string[];
  ctaLabel: string;
  featured: boolean;
}

export type ProjectCategory =
  | 'Reels'
  | 'Websites'
  | 'Branding'
  | 'Advertisement'
  | 'Restaurant'
  | 'Product';

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  clientName?: string;
  category: ProjectCategory;
  date: string;
  thumbnailUrl: string;
  mediaUrls: string[];
  videoUrl?: string;
  websiteUrl?: string;
  reelUrl?: string;
  featured: boolean;
  createdAt: string;
}

export interface WhyChooseItem {
  id: string;
  title: string;
  description: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  business: string;
  quote: string;
  rating: number;
  avatarUrl?: string;
}

export interface ContactInfo {
  phone: string;
  whatsapp: string;
  email: string;
  instagramHandle: string;
  instagramUrl: string;
  address: string;
  city: string;
  mapUrl?: string;
  mapEmbedUrl: string;
  hours: string;
}

export interface PublicAnalytics {
  totalProjects: number;
  totalReels: number;
  totalWebsites: number;
  totalEnquiries: number;
  openEnquiries: number;
  monthlyVisitors: number;
}

export interface SiteData {
  hero: HeroContent;
  services: ServiceItem[];
  pricing: PricingPlan[];
  projects: ProjectItem[];
  whyChoose: WhyChooseItem[];
  testimonials: TestimonialItem[];
  contact: ContactInfo;
  analytics: PublicAnalytics;
}

export interface InquiryItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  businessName?: string;
  service: string;
  budget?: string;
  message: string;
  status: 'pending' | 'completed';
  createdAt: string;
}

export interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
  hasSecurityQuestion?: boolean;
  securityQuestion?: string;
}

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Reels',
  'Websites',
  'Branding',
  'Advertisement',
  'Restaurant',
  'Product',
];
