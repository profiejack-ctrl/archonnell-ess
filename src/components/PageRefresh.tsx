import { useEffect, useRef, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import Icon from './Icon';
import { ArchonAlert } from '../utils/alerts';
import '../styles/refresh.css';

/** How long the button shows "Updated" after a successful refresh (ms). */
const DONE_MS = 2200;

/**
 * Refresh of an HR page (Applicant Management, Recruitment Management, Onboarding, Human Capital,
 * Employee Records): the page's records read again from the server through its own API (the same
 * permission checks). Read-only; one refresh at a time; on failure the records already shown stay.
 *
 * @param load fetches the page data and shows it (e.g. () => service.page().then(setData))
 */
export function usePageRefresh(load: () => Promise<unknown>) {
    const [refreshing, setRefreshing] = useState(false);
    const [refreshed, setRefreshed] = useState(false);
    const running = useRef(false);
    const doneTimer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(doneTimer.current), []);

    const refresh = async () => {
        if (running.current) return;
        running.current = true;
        setRefreshed(false);
        setRefreshing(true);
        try {
            await load();
            setRefreshed(true);
            window.clearTimeout(doneTimer.current);
            doneTimer.current = window.setTimeout(() => setRefreshed(false), DONE_MS);
            await ArchonAlert.success('The page now shows the latest records.', { title: 'Refreshed', timer: 1400 });
        } catch (err) {
            await ArchonAlert.error((err instanceof Error && err.message ? err.message : 'The records could not be refreshed.')
                + ' The records shown are from the last successful load.', { title: 'Refresh Failed' });
        } finally {
            running.current = false;
            setRefreshing(false);
        }
    };
    return { refreshing, refreshed, refresh };
}

/** Refresh button for a page header or filter toolbar: spins while refreshing, confirms briefly when done, icon-only on phones. */
export function RefreshButton({
    id,
    refreshing,
    refreshed,
    refresh,
    className,
    style,
}: {
    id: string;
    className?: string;
    style?: React.CSSProperties;
} & ReturnType<typeof usePageRefresh>) {
    const state = refreshing ? ' is-refreshing' : refreshed ? ' is-done' : '';
    const label = refreshing ? 'Refreshing…' : refreshed ? 'Updated' : 'Refresh';
    return (
        <button
            type="button"
            className={`btn btn-refresh${state}${className ? ' ' + className : ''}`}
            id={id}
            onClick={() => void refresh()}
            disabled={refreshing}
            style={style}
            title="Refresh Data"
            aria-label={refreshing ? 'Refreshing data' : 'Refresh Data'}
            aria-busy={refreshing}
        >
            <Icon as={refreshed && !refreshing ? Check : RefreshCw} className={refreshing ? 'icon-spin' : undefined} />
            <span className="btn-refresh-label" aria-live="polite">{label}</span>
        </button>
    );
}
