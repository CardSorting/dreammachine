/**
 * Landing page content configuration
 * Centralized content for musician-focused messaging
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
}

export const heroContent = {
  headline: {
    primary: 'Upload Your Music and',
    highlight: 'Watch the Machine Dream',
  },
  subheadline:
    'Transform your music into stunning visual storybooks. Upload your audio and watch as AI creates beautiful, synchronized visuals that bring your sound to life in an immersive video experience.',
  ctaPrimary: 'Get Started Free',
  ctaSecondary: 'Learn More',
  trustIndicators: {
    label: 'Powered by',
    technologies: ['Google Gemini 3 Pro', 'Nano Banana Pro'],
  },
};

export const features: Feature[] = [
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
      </svg>
    ),
    title: 'Upload Your Music',
    description:
      'Simply upload your audio file—any format, any length. Our platform accepts your music and transforms it into a visual narrative that syncs perfectly with your sound.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
    title: 'Watch the Machine Dream',
    description:
      'Powered by Google Gemini 3 Pro, our AI analyzes your music and generates stunning visuals that match the mood, rhythm, and energy of your sound. Each frame is crafted to create a cohesive visual storybook.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
      </svg>
    ),
    title: 'Visual Storybook Video',
    description:
      'Receive a beautifully crafted video where each scene flows seamlessly with your music. The AI creates a visual narrative that enhances your audio, perfect for sharing on social media or showcasing your work.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
    title: 'Synchronized Audio & Visuals',
    description:
      'Every visual element is perfectly timed with your music. The AI ensures that beats, melodies, and transitions are reflected in the visual storybook, creating an immersive experience.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
      </svg>
    ),
    title: 'Your Visual Library',
    description:
      'Every storybook video you create is stored in the cloud. Access your collection from anywhere, revisit your favorite visualizations, and never lose a single creation.',
  },
  {
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
      </svg>
    ),
    title: 'Customizable Styles',
    description:
      'Choose from various visual styles to match your music genre and aesthetic. From abstract animations to cinematic scenes, customize how your music is visualized.',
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
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For labels and organizations',
    features: [
      'Everything in Pro',
      'Custom video limits',
      'API access',
      'Dedicated support',
      'Custom integrations',
      'SLA guarantee',
    ],
    cta: 'Contact Sales',
    popular: false,
  },
];

export const ctaContent = {
  primary: {
    title: 'Ready to Visualize Your Music?',
    description:
      'Join musicians transforming their audio into stunning visual storybooks. Get started in seconds, no credit card required.',
    ctaPrimary: 'Get Started Free',
    ctaSecondary: 'View Pricing',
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
      { label: 'Pricing', href: '#pricing' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
    company: [
      { label: 'About', href: '#about' },
      { label: 'Contact', href: '#contact' },
      { label: 'Privacy Policy', href: '#privacy' },
      { label: 'Terms of Service', href: '#terms' },
    ],
  },
  copyright: `© ${new Date().getFullYear()} DreamBees Art. All rights reserved.`,
};

