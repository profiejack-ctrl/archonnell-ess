import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVertical, type LucideIcon } from 'lucide-react';
import Icon from './Icon';

export type RowActionTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

export interface RowAction {
    /** Tooltip / accessible name, and the text shown in the More Actions menu. */
    label: string;
    icon: LucideIcon;
    onClick?: () => void;
    /** A link (document view / download) instead of a button. */
    href?: string;
    target?: string;
    download?: boolean | string;
    tone?: RowActionTone;
    disabled?: boolean;
    /** Existing hook classes (e.g. btn-view-applicant) are kept on the element. */
    className?: string;
    id?: string;
}

/** Inline buttons on narrow screens (phones): the rest go to the More Actions menu. */
const COMPACT_QUERY = '(max-width: 640px)';

function useCompact(): boolean {
    const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia(COMPACT_QUERY).matches);
    useEffect(() => {
        const mq = window.matchMedia(COMPACT_QUERY);
        const on = () => setCompact(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    return compact;
}

/**
 * The Actions cell of every HRMS table: icon buttons with tooltips, same size and
 * spacing in every row. Up to `inline` actions are shown as buttons; with more,
 * the first `inline - 1` stay visible and the rest move to a More Actions (⋮) menu.
 * List actions most-used first and destructive ones last. `false` / `null`
 * entries are skipped, so conditions can be written inline.
 */
export default function RowActions({ actions, inline = 3, compactInline = 2 }: {
    actions: (RowAction | false | null | undefined)[];
    inline?: number;
    compactInline?: number;
}) {
    const list = actions.filter((a): a is RowAction => !!a);
    const max = useCompact() ? Math.min(compactInline, inline) : inline;
    const split = list.length > max ? Math.max(max - 1, 1) : list.length;
    const shown = list.slice(0, split);
    const more = list.slice(split);
    return (
        <div className="row-actions">
            {shown.map((a, i) => <ActionButton key={`${a.label}-${i}`} a={a} />)}
            {more.length > 0 && <MoreMenu actions={more} />}
        </div>
    );
}

function ActionButton({ a }: { a: RowAction }) {
    const cls = `table-action-btn row-action row-action--${a.tone ?? 'default'}${a.className ? ` ${a.className}` : ''}`;
    if (a.href && !a.disabled) {
        return (
            <a className={cls} id={a.id} href={a.href} target={a.target} rel={a.target === '_blank' ? 'noopener noreferrer' : undefined}
                download={a.download} title={a.label} aria-label={a.label} data-tooltip={a.label} onClick={a.onClick}><Icon as={a.icon} /></a>
        );
    }
    return (
        <button type="button" className={cls} id={a.id} title={a.label} aria-label={a.label} data-tooltip={a.label} disabled={a.disabled} onClick={a.onClick}>
            <Icon as={a.icon} />
        </button>
    );
}

/** ⋮ button + menu. The menu is rendered on <body> so the table's scroll container never clips it. */
function MoreMenu({ actions }: { actions: RowAction[] }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden' });
    const btn = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);

    const close = (refocus = false) => {
        setOpen(false);
        if (refocus) btn.current?.focus();
    };

    // Place the menu under the button (above it when there is no room), right-aligned, inside the viewport.
    const place = () => {
        if (!btn.current || !menu.current) return;
        const b = btn.current.getBoundingClientRect();
        const m = menu.current.getBoundingClientRect();
        const gap = 4;
        const below = b.bottom + gap + m.height <= window.innerHeight - 8;
        const top = below ? b.bottom + gap : Math.max(8, b.top - gap - m.height);
        const left = Math.min(Math.max(8, b.right - m.width), window.innerWidth - m.width - 8);
        setPos({ top, left, visibility: 'visible' });
    };
    useLayoutEffect(() => {
        if (open) place();
    }, [open]);

    // Keyboard users land on the first item once the menu is visible.
    const visible = pos.visibility === 'visible';
    useEffect(() => {
        if (open && visible) menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
    }, [open, visible]);

    useEffect(() => {
        if (!open) return;
        const outside = (e: MouseEvent | TouchEvent) => {
            const t = e.target as Node;
            if (!menu.current?.contains(t) && !btn.current?.contains(t)) close();
        };
        const escape = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') close(true); };
        // The table scrolls sideways on small screens: the menu follows its button.
        const follow = () => place();
        document.addEventListener('mousedown', outside);
        document.addEventListener('touchstart', outside);
        document.addEventListener('keydown', escape);
        window.addEventListener('resize', follow);
        window.addEventListener('scroll', follow, true);
        return () => {
            document.removeEventListener('mousedown', outside);
            document.removeEventListener('touchstart', outside);
            document.removeEventListener('keydown', escape);
            window.removeEventListener('resize', follow);
            window.removeEventListener('scroll', follow, true);
        };
    }, [open]);

    const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Tab') { e.preventDefault(); close(true); return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next].focus();
    };

    return (
        <>
            <button type="button" ref={btn} className="table-action-btn row-action row-action--default row-action-more" title="More actions" aria-label="More actions" data-tooltip="More actions"
                aria-haspopup="menu" aria-expanded={open} onClick={() => { setPos({ visibility: 'hidden' }); setOpen(o => !o); }}>
                <Icon as={EllipsisVertical} />
            </button>
            {open && createPortal(
                <div ref={menu} className="row-actions-menu" role="menu" style={pos} onKeyDown={onKey}>
                    {actions.map((a, i) => {
                        const cls = `row-actions-item row-actions-item--${a.tone ?? 'default'}${a.className ? ` ${a.className}` : ''}`;
                        const body = <><Icon as={a.icon} /><span>{a.label}</span></>;
                        return a.href && !a.disabled
                            ? <a key={i} role="menuitem" className={cls} id={a.id} href={a.href} target={a.target} download={a.download}
                                rel={a.target === '_blank' ? 'noopener noreferrer' : undefined} onClick={() => { close(); a.onClick?.(); }}>{body}</a>
                            : <button key={i} type="button" role="menuitem" className={cls} id={a.id} disabled={a.disabled}
                                onClick={() => { close(); a.onClick?.(); }}>{body}</button>;
                    })}
                </div>,
                document.body,
            )}
        </>
    );
}
