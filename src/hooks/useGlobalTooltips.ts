import { useEffect } from 'react';

export function useGlobalTooltips() {
  useEffect(() => {
    // Create the tooltip container element globally
    let tooltipEl = document.getElementById('global-custom-tooltip');
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.id = 'global-custom-tooltip';
      
      // Apply inline styles to ensure styling works regardless of Tailwind/CSS build setup
      tooltipEl.style.position = 'fixed';
      tooltipEl.style.zIndex = '99999';
      tooltipEl.style.pointerEvents = 'none';
      tooltipEl.style.opacity = '0';
      tooltipEl.style.backgroundColor = '#111827'; // bg-gray-900
      tooltipEl.style.color = '#ffffff'; // text-white
      tooltipEl.style.fontSize = '10px';
      tooltipEl.style.fontWeight = 'bold';
      tooltipEl.style.padding = '6px 8px'; // px-2 py-1.5
      tooltipEl.style.borderRadius = '4px'; // rounded
      tooltipEl.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'; // shadow-md
      tooltipEl.style.whiteSpace = 'nowrap';
      tooltipEl.style.transition = 'opacity 0.15s ease-out';
      
      // Create arrow element
      const arrowEl = document.createElement('div');
      arrowEl.id = 'global-custom-tooltip-arrow';
      arrowEl.style.position = 'absolute';
      arrowEl.style.borderWidth = '4px';
      arrowEl.style.borderStyle = 'solid';
      arrowEl.style.borderColor = 'transparent';
      tooltipEl.appendChild(arrowEl);
      
      document.body.appendChild(tooltipEl);
    }

    let activeElement: HTMLElement | null = null;

    const handleMouseEnter = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.closest !== 'function') return;
      
      // Find closest element with title, data-title or data-tooltip
      const titleEl = target.closest('[title], [data-title], [data-tooltip]') as HTMLElement | null;
      if (!titleEl) return;

      // Extract tooltip text
      const title = titleEl.getAttribute('title') || 
                    titleEl.getAttribute('data-title') || 
                    titleEl.getAttribute('data-tooltip');
      if (!title) return;

      // Check if tooltip should be ignored (e.g. no-tooltip elements)
      if (
        titleEl.hasAttribute('data-no-tooltip') || 
        titleEl.classList.contains('no-tooltip') ||
        titleEl.closest('.no-tooltip')
      ) {
        return;
      }

      // Prevent native browser tooltip from showing up
      titleEl.setAttribute('data-title', title);
      titleEl.removeAttribute('title');

      console.log("[Tooltip] Hover entered:", titleEl, "Text:", title);
      activeElement = titleEl;

      if (tooltipEl) {
        // Set the text content of the tooltip
        tooltipEl.textContent = title;
        
        // Re-create and append arrow
        const arrowEl = document.createElement('div');
        arrowEl.id = 'global-custom-tooltip-arrow';
        arrowEl.style.position = 'absolute';
        arrowEl.style.borderWidth = '4px';
        arrowEl.style.borderStyle = 'solid';
        arrowEl.style.borderColor = 'transparent';
        arrowEl.style.left = '50%';
        arrowEl.style.transform = 'translateX(-50%)';
        tooltipEl.appendChild(arrowEl);

        // Position the tooltip relative to the hovered element
        const rect = titleEl.getBoundingClientRect();
        
        // Temporarily make it visible to get actual width/height
        tooltipEl.style.opacity = '0';
        tooltipEl.style.display = 'block';
        const tooltipRect = tooltipEl.getBoundingClientRect();
        
        // Position top center relative to viewport (fixed)
        let top = rect.top - tooltipRect.height - 6;
        let left = rect.left + rect.width / 2 - tooltipRect.width / 2;
        
        // Keep inside screen bounds
        if (top < 4) {
          // Fallback to bottom if not enough space at top
          top = rect.bottom + 6;
          arrowEl.style.top = 'auto';
          arrowEl.style.bottom = '100%';
          arrowEl.style.borderTopColor = 'transparent';
          arrowEl.style.borderBottomColor = '#111827';
        } else {
          arrowEl.style.top = '100%';
          arrowEl.style.bottom = 'auto';
          arrowEl.style.borderTopColor = '#111827';
          arrowEl.style.borderBottomColor = 'transparent';
        }
        if (left < 4) {
          left = 4;
        } else if (left + tooltipRect.width > window.innerWidth - 4) {
          left = window.innerWidth - tooltipRect.width - 4;
        }

        tooltipEl.style.top = `${top}px`;
        tooltipEl.style.left = `${left}px`;
        tooltipEl.style.opacity = '1';
      }
    };

    const handleMouseLeave = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.closest !== 'function') return;

      const titleEl = target.closest('[data-title]') as HTMLElement | null;
      if (!titleEl) return;

      console.log("[Tooltip] Hover left:", titleEl);
      const savedTitle = titleEl.getAttribute('data-title');
      if (savedTitle) {
        titleEl.setAttribute('title', savedTitle);
      }

      if (tooltipEl) {
        tooltipEl.style.opacity = '0';
      }
      if (activeElement === titleEl) {
        activeElement = null;
      }
    };

    const handleClick = () => {
      if (tooltipEl) {
        tooltipEl.style.opacity = '0';
      }
    };

    const handleScroll = () => {
      if (tooltipEl) {
        tooltipEl.style.opacity = '0';
      }
    };

    const observer = new MutationObserver(() => {
      if (activeElement && !document.body.contains(activeElement)) {
        if (tooltipEl) {
          tooltipEl.style.opacity = '0';
        }
        activeElement = null;
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    document.addEventListener('mouseover', handleMouseEnter, true);
    document.addEventListener('mouseout', handleMouseLeave, true);
    document.addEventListener('click', handleClick, true);
    document.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mouseover', handleMouseEnter, true);
      document.removeEventListener('mouseout', handleMouseLeave, true);
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('scroll', handleScroll, true);
      observer.disconnect();
    };
  }, []);
}
