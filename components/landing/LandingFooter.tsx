'use client';

import React from 'react';
import { useTranslations } from '@/hooks/useSafeTranslations';
import { Link } from '@/i18n/routing';
import { useLandingPageContext } from '../../contexts/LandingPageContext';

export const LandingFooter: React.FC = () => {
  const { scrollToSection } = useLandingPageContext();
  const t = useTranslations('footer');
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
                {t('brand.name')}
              </span>
            </div>
            <p className="text-stone-400 mb-4 max-w-md">
              {t('brand.description')}
            </p>
            <p className="text-sm text-stone-500 mb-6">
              {t('brand.technologies')}
            </p>

            {/* Trust Badges */}
              <div className="flex flex-wrap gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>{t('trust.security')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>{t('trust.uptime')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                <span>{t('trust.support')}</span>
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
                  {t('links.product.features')}
                </a>
              </li>
              <li>
                <Link href="/feed" className="hover:text-white transition-colors">
                  {t('links.product.feed')}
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
                  {t('links.product.useCases')}
                </a>
                </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">Company</h3>
            <ul className="space-y-2">
              <li>
                <a href="#about" className="hover:text-white transition-colors">
                  {t('links.company.about')}
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition-colors">
                  {t('links.company.contact')}
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-white transition-colors">
                  {t('links.company.privacy')}
                </a>
              </li>
              <li>
                <a href="#terms" className="hover:text-white transition-colors">
                  {t('links.company.terms')}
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
                  {t('links.resources.faq')}
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:text-white transition-colors">
                  {t('links.resources.documentation')}
                </a>
              </li>
              <li>
                <a href="#support" className="hover:text-white transition-colors">
                  {t('links.resources.support')}
                </a>
                  </li>
              </ul>
            </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-stone-800 pt-8 text-center text-sm text-stone-500">
          <p>© {currentYear} {t('brand.name')}. {t('copyright')}</p>
        </div>
      </div>
    </footer>
  );
};

