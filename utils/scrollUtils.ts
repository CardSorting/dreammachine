/**
 * Utility functions for smooth scrolling behavior
 */

export interface ScrollOptions {
  behavior?: ScrollBehavior;
  block?: ScrollLogicalPosition;
  inline?: ScrollLogicalPosition;
}

/**
 * Scrolls to an element by its ID
 * @param id - The ID of the element to scroll to
 * @param options - Optional scroll behavior options
 */
export function scrollToElement(
  id: string,
  options: ScrollOptions = { behavior: 'smooth', block: 'start' }
): void {
  if (typeof window === 'undefined') return;

  const element = document.getElementById(id);
  if (element) {
    element.scrollIntoView({
      behavior: options.behavior || 'smooth',
      block: options.block || 'start',
      inline: options.inline || 'nearest',
    });
  }
}

/**
 * Scrolls to the top of the page
 * @param options - Optional scroll behavior options
 */
export function scrollToTop(
  options: ScrollOptions = { behavior: 'smooth' }
): void {
  if (typeof window === 'undefined') return;

  window.scrollTo({
    top: 0,
    behavior: options.behavior || 'smooth',
  });
}

