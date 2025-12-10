/**
 * Landing page content configuration
 * Centralized content with multi-segment messaging (musicians, creators, labels)
 * Enables easy updates and future i18n support
 */

import React from 'react';

export interface Feature {
  icon: React.ReactNode;
  title: string;
  description: string;
}

export interface Step {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

export interface PricingTier {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  popular: boolean;
  valueComparison?: string;
}

export interface Testimonial {
  name: string;
  role: string;
  company?: string;
  quote: string;
  avatar?: string;
}

export interface UseCase {
  title: string;
  description: string;
  segment: 'musicians' | 'creators' | 'labels';
  benefits: string[];
}

export interface FAQ {
  question: string;
  answer: string;
}

export const heroContent = {
  headline: {
    primary: 'Turn Your Music Into',
    highlight: 'Stunning Visual Stories',
  },
  subheadline:
    'Create professional music videos in minutes with AI. Perfect for musicians, creators, and labels. No video production skills required.',
  ctaPrimary: 'Start Creating Free',
  ctaSecondary: 'See How It Works',
  trustIndicators: {
    label: 'Trusted by creators worldwide',
    stats: [
      { value: '10K+', label: 'Videos Created' },
      { value: '2K+', label: 'Active Creators' },
      { value: '5K+', label: 'Stories Shared' },
    ],
    technologies: ['Powered by Google Gemini 3 Pro'],
  },
};

export const features: Feature[] = [
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
    title: 'Generate in Under 5 Minutes',
    description:
      'Create professional music videos in minutes, not months. Our AI-powered platform generates stunning visual storybooks that sync perfectly with your music—no video production skills required.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
      </svg>
    ),
    title: 'Perfect Audio Synchronization',
    description:
      'Every visual element is perfectly timed with your music. The AI analyzes beats, melodies, and transitions to create an immersive experience that enhances your audio.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
      </svg>
    ),
    title: 'Professional Video Export',
    description:
      'Download your beautifully crafted visual storybook in HD or 4K. Perfect for sharing on social media, YouTube, or showcasing your work to labels and fans.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
      </svg>
    ),
    title: 'Multiple Visual Styles',
    description:
      'Choose from various visual styles to match your music genre and aesthetic. From abstract animations to cinematic scenes, customize how your music is visualized.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
      </svg>
    ),
    title: 'Cloud Storage & Library',
    description:
      'Every storybook video you create is stored securely in the cloud. Access your collection from anywhere, revisit your favorite visualizations, and never lose a single creation.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: 'Save Thousands on Production',
    description:
      'Skip expensive video production costs. Create professional music videos for a fraction of traditional production costs—starting at just $19/month.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
      </svg>
    ),
    title: 'Share & Discover',
    description:
      'Share your creations with the world and discover inspiring stories from other creators. Build your audience and get inspired by the community.',
  },
];

export const steps: Step[] = [
  {
    number: '1',
    title: 'Upload Your Music',
    description:
      "Upload your audio file in any format. Whether it's a full track, demo, or snippet, our platform accepts it all. Add optional context about the mood or theme to guide the visualization.",
    icon: (
      <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
      </svg>
    ),
  },
  {
    number: '2',
    title: 'Watch the Machine Dream',
    description:
      'Our AI analyzes your music and generates stunning visuals that sync with every beat and melody. It creates a visual storybook where each scene flows seamlessly with your sound.',
    icon: (
      <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
  {
    number: '3',
    title: 'Your Storybook Video Awaits',
    description:
      'Download your beautifully crafted visual storybook video. Share it on social media, use it for promotion, or keep it as a unique visual representation of your music.',
    icon: (
      <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
  },
];

export const pricingTiers: PricingTier[] = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    description: 'Perfect for trying out the platform',
    features: [
      '3 storybook videos per month',
      'Basic visual styles',
      'Standard processing',
      'Cloud storage',
      'HD video export',
    ],
    cta: 'Get Started',
    popular: false,
    valueComparison: 'vs. $500+ for traditional video production',
  },
  {
    name: 'Pro',
    price: '$19',
    period: 'month',
    description: 'For musicians and creators',
    features: [
      'Unlimited storybook videos',
      'All visual styles',
      'Priority processing',
      'Advanced customization',
      '4K video export',
      'Priority support',
    ],
    cta: 'Start Free Trial',
    popular: true,
    valueComparison: 'Save $500+ per video vs. traditional production',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For labels and organizations',
    features: [
      'Everything in Pro',
      'Custom video limits',
      'API access for automation',
      'Bulk processing capabilities',
      'Dedicated account manager',
      'Custom integrations',
      'SLA guarantee (99.9% uptime)',
      'White-label options',
    ],
    cta: 'Contact Sales',
    popular: false,
    valueComparison: 'Scale content production for your entire roster',
  },
];

export const ctaContent = {
  primary: {
    title: 'Ready to Visualize Your Music?',
    description:
      'Join 2,000+ creators already transforming their audio into stunning visual storybooks. Get started in seconds—no credit card required, cancel anytime.',
    ctaPrimary: 'Start Creating Free',
    ctaSecondary: 'View Pricing',
    urgency: 'Join creators worldwide',
    riskReversal: 'No credit card required • Cancel anytime • 14-day free trial',
  },
};

export const footerContent = {
  brand: {
    name: 'DreamBees Art',
    description: 'Transform your music into stunning visual storybooks powered by AI.',
    technologies: 'Powered by Google Gemini 3 Pro & Nano Banana Pro',
  },
  links: {
    product: [
      { label: 'Features', href: '#features' },
      { label: 'Discover', href: '/discover' },
      { label: 'Pricing', href: '#pricing' },
      { label: 'Use Cases', href: '#use-cases' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
    company: [
      { label: 'About', href: '#about' },
      { label: 'Contact', href: '#contact' },
      { label: 'Privacy Policy', href: '#privacy' },
      { label: 'Terms of Service', href: '#terms' },
    ],
    resources: [
      { label: 'FAQ', href: '#faq' },
      { label: 'Documentation', href: '#docs' },
      { label: 'Support', href: '#support' },
    ],
  },
  social: {
    twitter: '#',
    instagram: '#',
    youtube: '#',
  },
  trust: {
    security: 'SOC 2 Compliant',
    uptime: '99.9% Uptime',
    support: '24/7 Support',
  },
  copyright: `© ${new Date().getFullYear()} DreamBees Art. All rights reserved.`,
};

export const socialProof = {
  stats: [
    { value: '10,000+', label: 'Videos Created' },
    { value: '2,000+', label: 'Active Creators' },
    { value: '50+', label: 'Countries' },
  ],
  testimonials: [
    {
      name: 'Sarah Chen',
      role: 'Independent Musician',
      quote: 'I created my first music video in 5 minutes. This would have cost me $2,000 with a production company. Game changer!',
    },
    {
      name: 'Marcus Johnson',
      role: 'Content Creator',
      quote: 'My engagement rates doubled after using Storybook Weaver. The visuals sync perfectly with my audio and my audience loves it.',
    },
    {
      name: 'Lisa Park',
      role: 'Label Manager',
      company: 'Indie Records',
      quote: 'We use this for all our artists now. It scales perfectly and the quality is professional. Our artists love the results.',
    },
  ],
};

export const useCases: UseCase[] = [
  {
    title: 'Promote Your Latest Track',
    segment: 'musicians',
    description: 'Create professional music videos to promote your releases on social media, YouTube, and streaming platforms.',
    benefits: [
      'Stand out from the crowd',
      'Save thousands on production costs',
      'Share instantly on all platforms',
    ],
  },
  {
    title: 'Engage Your Audience',
    segment: 'creators',
    description: 'Create viral-ready visual content that syncs perfectly with your audio. Boost engagement and grow your following.',
    benefits: [
      'Increase engagement rates',
      'Create unique, shareable content',
      'No video editing skills needed',
    ],
  },
  {
    title: 'Scale Content Production',
    segment: 'labels',
    description: 'Generate professional visual content for your entire roster. API access and bulk processing for maximum efficiency.',
    benefits: [
      'Scale content for multiple artists',
      'API access for automation',
      'Dedicated support and SLA',
    ],
  },
];

export const faqs: FAQ[] = [
  {
    question: 'How long does it take to create a video?',
    answer: 'Most videos are generated in under 5 minutes. Processing time depends on the length of your audio file, but typically ranges from 2-10 minutes.',
  },
  {
    question: 'What audio formats do you support?',
    answer: 'We support all common audio formats including MP3, WAV, M4A, FLAC, and more. Upload any audio file up to 10 minutes in length.',
  },
  {
    question: 'Do I need video production skills?',
    answer: 'Not at all! Our AI handles everything. Just upload your music, choose a style, and let our platform create your visual storybook automatically.',
  },
  {
    question: 'Can I use the videos commercially?',
    answer: 'Yes! All videos created on our platform can be used for commercial purposes, including social media, YouTube, and promotional materials.',
  },
  {
    question: 'What happens if I cancel my subscription?',
    answer: 'You can cancel anytime. Your existing videos remain accessible, and you can continue using the free tier with 3 videos per month.',
  },
  {
    question: 'Is my music secure and private?',
    answer: 'Absolutely. We use enterprise-grade security and encryption. Your audio files are processed securely and never shared with third parties.',
  },
  {
    question: 'Can I customize the visual style?',
    answer: 'Yes! Pro and Enterprise users can choose from multiple visual styles and customize colors, themes, and visual elements to match their brand.',
  },
  {
    question: 'What video quality do I get?',
    answer: 'Free tier includes HD (1080p) export. Pro and Enterprise tiers include 4K (2160p) export for the highest quality results.',
  },
];

