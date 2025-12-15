'use client';

import React from 'react';
import Link from 'next/link';
import { useLandingPageContext } from '../../contexts/LandingPageContext';

export const LandingFooter: React.FC = () => {
  const { scrollToSection } = useLandingPageContext();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-stone-900 text-stone-300 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-8">
          {/* Brand */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <svg
                className="w-6 h-6 text-white"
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
              <span className="font-serif font-bold text-xl text-white">
                DreamBees Art
              </span>
            </div>
            <p className="text-stone-400 mb-4 max-w-md">
              Transform your music into stunning videos powered by AI.
            </p>
            <p className="text-sm text-stone-500 mb-6">
              Powered by Google Gemini 3 Pro & Nano Banana Pro
            </p>

            {/* Trust Badges */}
              <div className="flex flex-wrap gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>SOC 2 Compliant</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>99.9% Uptime</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>24/7 Support</span>
              </div>
            </div>
          </div>

          {/* Links */}
          <div>
            <h3 className="font-semibold text-white mb-4">Product</h3>
            <ul className="space-y-2">
              <li>
                    <a
                  href="#features"
                      className="hover:text-white transition-colors"
                      onClick={(e) => {
                        e.preventDefault();
                    scrollToSection('features');
                  }}
                >
                  Features
                </a>
              </li>
              <li>
                <Link href="/create" className="hover:text-white transition-colors">
                  Create
                    </Link>
              </li>
              <li>
                <a
                  href="#use-cases"
                  className="hover:text-white transition-colors"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('use-cases');
                  }}
                >
                  Use Cases
                </a>
                </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">Company</h3>
            <ul className="space-y-2">
              <li>
                <a href="#about" className="hover:text-white transition-colors">
                  About
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition-colors">
                  Contact
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#terms" className="hover:text-white transition-colors">
                  Terms of Service
                </a>
                </li>
            </ul>
          </div>

            <div>
              <h3 className="font-semibold text-white mb-4">Resources</h3>
              <ul className="space-y-2">
              <li>
                      <a
                  href="#faq"
                        className="hover:text-white transition-colors"
                        onClick={(e) => {
                          e.preventDefault();
                    scrollToSection('faq');
                  }}
                >
                  FAQ
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-white transition-colors">
                  Documentation
                </a>
              </li>
              <li>
                <a href="#support" className="hover:text-white transition-colors">
                  Support
                </a>
                  </li>
              </ul>
            </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-stone-800 pt-8 text-center text-sm text-stone-500">
          <p>© {currentYear} DreamBees Art. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};
