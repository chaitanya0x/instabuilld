import type {
  ContactInfo,
  HeroContent,
  InquiryItem,
  PricingPlan,
  ProjectItem,
  ServiceItem,
  TestimonialItem,
  WhyChooseItem,
} from '../src/types.ts';

export interface StoredCmsData {
  hero: HeroContent;
  services: ServiceItem[];
  pricing: PricingPlan[];
  projects: ProjectItem[];
  whyChoose: WhyChooseItem[];
  testimonials: TestimonialItem[];
  contact: ContactInfo;
  inquiries: InquiryItem[];
  monthlyVisitors: Record<string, number>;
}

const currentMonthKey = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

export function createDefaultCmsData(): StoredCmsData {
  const monthKey = currentMonthKey();

  return {
    hero: {
      kicker: 'Cinematic Production & Web Studio',
      headline: 'We Build Brands That People Remember.',
      subheading:
        'Professional Cinematic Reels & Business Websites That Grow Your Brand.',
      heroImage: '/src/assets/images/hero_cinema_studio_1797836305134.jpg',
      stats: [
        { value: '100+', label: 'Projects Delivered' },
        { value: '24–48h', label: 'Fast Delivery' },
        { value: 'Startup', label: 'Friendly Pricing' },
        { value: '4K', label: 'Premium Quality' },
      ],
    },
    services: [
      {
        id: 'srv-reels',
        order: 1,
        title: 'Cinematic Reels',
        summary:
          'Professional cinematic reels for Instagram, products, businesses, and personal brands crafted to stop the scroll and hold attention.',
        idealFor: ['Instagram Creators', 'Restaurants', 'Product Brands', 'Founders'],
        features: [
          '4K Quality',
          'Smooth Editing',
          'Trendy Transitions',
          'Color Grading',
          'Sound Design',
          'Instagram Collaboration',
        ],
        icon: 'film',
      },
      {
        id: 'srv-websites',
        order: 2,
        title: 'Business Websites',
        summary:
          'Fast, modern websites engineered to turn visitors into enquiries and give your business immediate digital credibility.',
        idealFor: [
          'Shops',
          'Startups',
          'Restaurants',
          'Personal Brands',
          'Agencies',
          'Online Businesses',
        ],
        features: [
          'Responsive Design',
          'Fast Loading',
          'Free Domain (1 Year)',
          'Free Maintenance (1 Year)',
          'Modern UI',
          'SEO Friendly',
        ],
        icon: 'globe',
      },
      {
        id: 'srv-commercial',
        order: 3,
        title: 'Commercial Ads & Brand Promotions',
        summary:
          'High-impact launch trailers, product advertisement cuts, and cohesive visual identity systems designed for paid campaigns.',
        idealFor: ['D2C Launches', 'Local Flagships', 'Events', 'SaaS Products'],
        features: [
          'Story-First Pacing',
          'Licensed Soundscapes',
          'Multi-Ratio Exports',
          'Hook Optimization',
          'Campaign Visual Kit',
          'Dedicated Revisions',
        ],
        icon: 'megaphone',
      },
    ],
    pricing: [
      {
        id: 'plan-reel',
        name: 'Professional Reel',
        price: 499,
        currency: '₹',
        unitLabel: 'per reel',
        description:
          'A sharp, color-graded cinematic edit ready to elevate your Instagram presence.',
        features: [
          'One Cinematic Reel',
          'Professional Editing',
          'Instagram Collaboration',
          'HD Export',
        ],
        ctaLabel: 'Book Now',
        featured: false,
      },
      {
        id: 'plan-monthly',
        name: 'Monthly Reel Package',
        price: 799,
        currency: '₹',
        unitLabel: 'per month',
        description:
          'Consistent short-form momentum with priority editing and rapid turnaround.',
        features: [
          '4 Professional Reels',
          'Instagram Collaboration',
          'Priority Editing',
          'Fast Delivery',
        ],
        ctaLabel: 'Choose Plan',
        featured: true,
      },
      {
        id: 'plan-website',
        name: 'Business Website',
        price: 2499,
        currency: '₹',
        unitLabel: 'complete build',
        description:
          'A custom mobile-responsive website with your first year of domain and care included.',
        features: [
          'Premium Website',
          'Free Domain for 1 Year',
          'Free Service & Maintenance for 1 Year',
          'Mobile Responsive',
          'Fast Loading',
          'Modern Design',
        ],
        ctaLabel: 'Get Website',
        featured: false,
      },
    ],
    projects: [],
    whyChoose: [
      {
        id: 'wc-1',
        title: 'Premium Editing',
        description:
          'Frame-accurate cuts, cohesive color grading, and crisp sound design on every deliverable.',
      },
      {
        id: 'wc-2',
        title: 'Affordable Pricing',
        description:
          'Studio-grade reels and complete websites priced clearly for growing founders and local brands.',
      },
      {
        id: 'wc-3',
        title: 'Fast Delivery',
        description:
          'Predictable turnaround windows so your launches and weekly content calendar stay on schedule.',
      },
      {
        id: 'wc-4',
        title: 'Modern Design',
        description:
          'Clean visual systems inspired by leading product companies, built to stand out on every screen.',
      },
      {
        id: 'wc-5',
        title: 'Creative Team',
        description:
          'Editors, colorists, and web engineers working under one roof with shared artistic direction.',
      },
      {
        id: 'wc-6',
        title: 'Startup Friendly',
        description:
          'Flexible packages and rapid iterations designed for early-stage teams moving quickly.',
      },
      {
        id: 'wc-7',
        title: 'One-Year Website Support',
        description:
          'Every business website includes your domain and full maintenance support for the first year.',
      },
      {
        id: 'wc-8',
        title: 'Professional Communication',
        description:
          'Direct WhatsApp and email updates with clear milestones from kickoff to final export.',
      },
    ],
    testimonials: [
      {
        id: 'test-1',
        name: 'Aarav Kulkarni',
        role: 'Founder',
        business: 'Ember Table Bistro',
        quote:
          'Instant Cuts completely transformed our Instagram page. Our weekend table bookings grew noticeably within the first month. Highly recommended.',
        rating: 5,
        avatarUrl: '/src/assets/images/avatar_founder_one_1797836306185.jpg',
      },
      {
        id: 'test-2',
        name: 'Meera Nair',
        role: 'Co-Founder',
        business: 'Verve Technologies',
        quote:
          'The website looks amazing and was delivered quickly. Clean dark aesthetics, instant mobile loading, and smooth support whenever we needed edits.',
        rating: 5,
      },
      {
        id: 'test-3',
        name: 'Rohan Deshmukh',
        role: 'Creative Director',
        business: 'Aureon Audio',
        quote:
          'Their color grading and sound design gave our product launch reel the polish of a much larger studio—at a fraction of the usual budget.',
        rating: 5,
      },
    ],
    contact: {
      phone: '+91 91826 69546',
      whatsapp: '919182669546',
      email: 'heychaitanya1@gmail.com',
      instagramHandle: '@instant_.cuts',
      instagramUrl: 'https://instagram.com/instant_.cuts',
      address: 'Eluru',
      city: 'Eluru, Andhra Pradesh, India',
      mapUrl: 'https://maps.app.goo.gl/j2fkVn1itEjxPUXCA?g_st=ac',
      mapEmbedUrl: '',
      hours: 'Mon – Sat · 10:00 AM – 8:00 PM IST',
    },
    inquiries: [],
    monthlyVisitors: {
      [monthKey]: 184,
    },
  };
}
