'use client';

import React from 'react';
import { Button } from '../Button';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';
import { heroContent } from '../../data/landing/content';

export const HeroSection: React.FC = () => {
  const { handleGetStarted, scrollToSection } = useLandingPageContext();

  return (
    <SectionWrapper variant="default" className="relative overflow-hidden">
      <div className="text-center max-w-4xl mx-auto">
        {/* Music Icon/Illustration */}
        <div className="mb-10 flex justify-center">
          <div className="w-24 h-24 md:w-32 md:h-32 bg-gradient-to-br from-indigo-100 to-indigo-50 rounded-2xl flex items-center justify-center transform rotate-[-5deg] shadow-xl hover:rotate-0 transition-transform duration-300">
            <svg
              className="w-12 h-12 md:w-16 md:h-16 text-indigo-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
              />
            </svg>
          </div>
        </div>

        {/* Headline */}
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-serif font-bold text-stone-900 mb-6 leading-tight tracking-tight">
          {heroContent.headline.primary}
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
            {heroContent.headline.highlight}
          </span>
        </h1>

        {/* Subheadline */}
        <p className="text-xl md:text-2xl text-stone-600 mb-12 max-w-2xl mx-auto leading-relaxed font-light">
          {heroContent.subheadline}
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Button
            onClick={handleGetStarted}
            variant="primary"
            className="text-lg px-8 py-4 w-full sm:w-auto"
          >
            {heroContent.ctaPrimary}
          </Button>
          <Button
            variant="outline"
            className="text-lg px-8 py-4 w-full sm:w-auto"
            onClick={() => scrollToSection('features')}
          >
            {heroContent.ctaSecondary}
          </Button>
        </div>

        {/* Trust indicators */}
        <div className="mt-12 pt-8 border-t border-stone-200">
          <p className="text-sm text-stone-500 mb-4">{heroContent.trustIndicators.label}</p>
          <div className="flex flex-wrap justify-center items-center gap-8 mb-4">
            {heroContent.trustIndicators.stats?.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-2xl font-bold text-indigo-600">{stat.value}</div>
                <div className="text-sm text-stone-600">{stat.label}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-center items-center gap-6 text-stone-600">
            {heroContent.trustIndicators.technologies.map((tech, index) => (
              <React.Fragment key={tech}>
                <span className="text-sm font-semibold">{tech}</span>
                {index < heroContent.trustIndicators.technologies.length - 1 && (
                  <span className="text-stone-300">•</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Decorative elements */}
      <div className="absolute top-0 left-0 w-72 h-72 bg-indigo-50 rounded-full blur-3xl opacity-30 -z-10"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-stone-100 rounded-full blur-3xl opacity-30 -z-10"></div>
    </SectionWrapper>
  );
};

