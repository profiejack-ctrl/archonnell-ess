import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';
import Icon from './Icon';

interface TooltipPosition {
    top: number;
    left: number;
    placement: 'top' | 'bottom';
    arrowLeft: number;
}

interface FloatingTooltipState {
    visible: boolean;
    text: string;
    pos: TooltipPosition;
}

/**
 * Global Portal Tooltip for HRMS
 * Renders on document.body so it is NEVER clipped by table wrappers, cards, or modals.
 */
let setGlobalTooltipState: ((state: FloatingTooltipState | null) => void) | null = null;
let activeElement: HTMLElement | null = null;
let showTimeout: any = null;

export function TooltipHost() {
    const [state, setState] = useState<FloatingTooltipState | null>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setGlobalTooltipState = setState;
        return () => {
            setGlobalTooltipState = null;
        };
    }, []);

    // Synchronously refine exact coordinates and arrow alignment based on true DOM measurement
    useLayoutEffect(() => {
        if (!state?.visible || !activeElement || !tooltipRef.current) return;
        const tooltipEl = tooltipRef.current;
        const target = activeElement;
        const rect = target.getBoundingClientRect();
        const tooltipRect = tooltipEl.getBoundingClientRect();
        const tooltipWidth = tooltipRect.width;
        const tooltipHeight = tooltipRect.height;
        const gap = 8;
        const viewportWidth = window.innerWidth;

        // Vertical positioning
        let placement: 'top' | 'bottom' = 'top';
        let top = rect.top - tooltipHeight - gap;

        // If top would clip into viewport top or header, flip to bottom
        if (top < 10) {
            placement = 'bottom';
            top = rect.bottom + gap;
        }

        // Horizontal centering relative to the hovered button
        const targetCenter = rect.left + rect.width / 2;
        let left = targetCenter - tooltipWidth / 2;

        // Viewport boundary clamping (keep at least 12px from left and right edges)
        const minLeft = 12;
        const maxLeft = viewportWidth - tooltipWidth - 12;
        if (left < minLeft) left = minLeft;
        if (left > maxLeft) left = maxLeft;

        // Arrow position relative to the tooltip box, pointing directly at button center
        const arrowLeft = Math.max(12, Math.min(tooltipWidth - 12, targetCenter - left));

        tooltipEl.style.top = `${Math.round(top)}px`;
        tooltipEl.style.left = `${Math.round(left)}px`;

        const arrowEl = tooltipEl.querySelector('.hrms-tooltip-arrow') as HTMLElement;
        if (arrowEl) {
            arrowEl.style.left = `${Math.round(arrowLeft)}px`;
        }

        tooltipEl.classList.remove('hrms-tooltip-top', 'hrms-tooltip-bottom');
        tooltipEl.classList.add(`hrms-tooltip-${placement}`);
    }, [state]);

    if (!state || !state.visible || !state.text) return null;

    const { top, left, placement, arrowLeft } = state.pos;

    return createPortal(
        <div
            ref={tooltipRef}
            className={`hrms-tooltip-portal hrms-tooltip-${placement}`}
            role="tooltip"
            style={{
                position: 'fixed',
                top: `${top}px`,
                left: `${left}px`,
                zIndex: 99999,
                pointerEvents: 'none',
            }}
        >
            <div className="hrms-tooltip-content">
                {state.text}
            </div>
            <div
                className="hrms-tooltip-arrow"
                style={{
                    left: `${arrowLeft}px`,
                }}
            />
        </div>,
        document.body,
    );
}

function calculatePosition(target: HTMLElement, text: string): TooltipPosition {
    const rect = target.getBoundingClientRect();
    const approxCharWidth = 7.2;
    const padding = 24;
    const tooltipWidth = Math.min(290, Math.max(90, Math.round(text.length * approxCharWidth + padding)));
    const estimatedHeight = text.length > 40 ? 50 : 32;
    const gap = 8;
    const viewportWidth = window.innerWidth;

    // Check vertical space
    let placement: 'top' | 'bottom' = 'top';
    let top = rect.top - estimatedHeight - gap;

    if (top < 10) {
        placement = 'bottom';
        top = rect.bottom + gap;
    }

    // Horizontal centering
    const targetCenter = rect.left + rect.width / 2;
    let left = targetCenter - tooltipWidth / 2;

    // Viewport clamping
    const minLeft = 12;
    const maxLeft = viewportWidth - tooltipWidth - 12;
    if (left < minLeft) left = minLeft;
    if (left > maxLeft) left = maxLeft;

    // Arrow alignment relative to tooltip box
    const arrowLeft = Math.max(12, Math.min(tooltipWidth - 12, targetCenter - left));

    return {
        top: Math.round(top),
        left: Math.round(left),
        placement,
        arrowLeft: Math.round(arrowLeft),
    };
}

export function showTooltipForElement(target: HTMLElement, text: string) {
    if (!text.trim() || !setGlobalTooltipState) return;

    // Temporarily hide native browser title to avoid duplicate native OS tooltips
    if (target.hasAttribute('title') && target.getAttribute('title')) {
        target.dataset.hrmsOriginalTitle = target.getAttribute('title') || '';
        target.removeAttribute('title');
    }

    activeElement = target;
    const pos = calculatePosition(target, text);

    setGlobalTooltipState({
        visible: true,
        text,
        pos,
    });
}

export function hideTooltip() {
    if (showTimeout) {
        clearTimeout(showTimeout);
        showTimeout = null;
    }
    if (activeElement) {
        if (activeElement.dataset.hrmsOriginalTitle) {
            activeElement.setAttribute('title', activeElement.dataset.hrmsOriginalTitle);
            delete activeElement.dataset.hrmsOriginalTitle;
        }
        activeElement = null;
    }
    if (setGlobalTooltipState) {
        setGlobalTooltipState(null);
    }
}

/**
 * Hook to automatically activate rich tooltips on any element with [data-tooltip]
 * inside the given container ref or root element.
 */
export function useAutoTooltips(containerRef?: React.RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = containerRef?.current || document;

        const handleMouseEnter = (e: Event) => {
            const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement;
            if (!target) return;

            const text = target.getAttribute('data-tooltip') || '';
            if (!text.trim()) return;

            if (showTimeout) clearTimeout(showTimeout);

            // If a tooltip is already visible, transition immediately; otherwise grace debounce
            if (activeElement) {
                showTooltipForElement(target, text);
            } else {
                showTimeout = setTimeout(() => {
                    showTooltipForElement(target, text);
                }, 100);
            }
        };

        const handleMouseLeave = (e: Event) => {
            const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement;
            if (target && target === activeElement) {
                hideTooltip();
            }
        };

        const handleFocusIn = (e: Event) => {
            const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement;
            if (!target) return;
            const text = target.getAttribute('data-tooltip') || '';
            if (text.trim()) showTooltipForElement(target, text);
        };

        const handleFocusOut = () => {
            hideTooltip();
        };

        const handleScroll = () => {
            hideTooltip();
        };

        const handleResize = () => {
            hideTooltip();
        };

        root.addEventListener('mouseenter', handleMouseEnter, true);
        root.addEventListener('mouseleave', handleMouseLeave, true);
        root.addEventListener('focusin', handleFocusIn, true);
        root.addEventListener('focusout', handleFocusOut, true);
        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('resize', handleResize, true);

        return () => {
            root.removeEventListener('mouseenter', handleMouseEnter, true);
            root.removeEventListener('mouseleave', handleMouseLeave, true);
            root.removeEventListener('focusin', handleFocusIn, true);
            root.removeEventListener('focusout', handleFocusOut, true);
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('resize', handleResize, true);
            hideTooltip();
        };
    }, [containerRef]);
}

/**
 * Explicit React Tooltip wrapper component
 */
export function Tooltip({ content, children, className, style }: {
    content: string;
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
}) {
    const ref = useRef<HTMLSpanElement>(null);

    const onEnter = () => {
        if (ref.current && content) {
            showTooltipForElement(ref.current, content);
        }
    };

    const onLeave = () => {
        hideTooltip();
    };

    return (
        <span
            ref={ref}
            className={`hrms-tooltip-trigger${className ? ` ${className}` : ''}`}
            style={{ display: 'inline-flex', verticalAlign: 'middle', ...style }}
            data-tooltip={content}
            onMouseEnter={onEnter}
            onMouseLeave={onLeave}
            onFocus={onEnter}
            onBlur={onLeave}
        >
            {children}
        </span>
    );
}

/**
 * Standard Info Icon with Tooltip
 */
export function InfoTooltip({ content, style }: { content: string; style?: CSSProperties }) {
    return (
        <span
            className="hrms-info-tooltip-btn"
            data-tooltip={content}
            tabIndex={0}
            aria-label={content}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                cursor: 'help',
                marginLeft: '0.35rem',
                fontSize: '0.85rem',
                opacity: 0.75,
                transition: 'opacity 0.15s ease, color 0.15s ease',
                ...style,
            }}
        >
            <Icon as={Info} />
        </span>
    );
}

