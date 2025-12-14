'use client';

import React from 'react';
import { SectionWrapper } from './SectionWrapper';
import { SectionHeader } from './SectionHeader';

export const SocialProofSection: React.FC = () => {
  const stats = [
    { value: '10,000+', label: 'Videos Created' },
    { value: '2,000+', label: 'Active Creators' },
    { value: '50+', label: 'Countries' },
  ];

  const testimonials = [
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
  ];

  return (
    <SectionWrapper id="social-proof" variant="white">
      <SectionHeader
        title="Trusted by Creators Worldwide"
        subtitle="Join thousands of musicians, creators, and labels using Storybook Weaver"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        {stats.map((stat, index) => (
          <div key={index} className="text-center">
            <div className="text-4xl md:text-5xl font-bold text-indigo-600 mb-2">
              {stat.value}
            </div>
            <div className="text-lg text-stone-600">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Testimonials */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {testimonials.map((testimonial, index) => (
          <div
            key={index}
            className="bg-stone-50 rounded-2xl p-6 border border-stone-200 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                <span className="text-indigo-600 font-semibold text-lg">
                  {testimonial.name.charAt(0)}
                </span>
              </div>
              <div>
                <div className="font-semibold text-stone-900">{testimonial.name}</div>
                <div className="text-sm text-stone-600">
                  {testimonial.role}
                  {testimonial.company && ` • ${testimonial.company}`}
                </div>
              </div>
            </div>
            <p className="text-stone-700 italic">"{testimonial.quote}"</p>
          </div>
        ))}
      </div>
    </SectionWrapper>
  );
};
