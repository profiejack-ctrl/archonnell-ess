import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Eye, FileWarning, History, RotateCcw, Upload, XCircle, CalendarX2, FileX2 } from 'lucide-react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import RowActions, { type RowAction } from '../../components/RowActions';
import { Badge } from '../../components/ui';
import {
    HISTORY_BADGE, STATUS_BADGE, UPLOAD_ACCEPT, checkUploadFile, documents201Service, fileSize,
    type ChecklistItem, type Decision, type DocType201, type Document201, type SlotStatus, type Summary201, type UploadFields,
} from '../../services/documents201Service';
import { ArchonAlert, confirmDialog, esc, promptText } from '../../utils/alerts';
import { phpFjY, phpMjYgiA } from '../../utils/format';
import '../../styles/file201.css';

export const hint = { fontSize: '0.75rem', color: 'var(--text-muted)' } as const;
const req = <span style={{ color: 'var(--danger)' }}>*</span>;

export function StatusBadge({ status }: { status: SlotStatus }) {
    return <Badge variant={STATUS_BADGE[status] ?? 'badge-secondary'}>{status}</Badge>;
}

/** Summary chips of one 201 file (required complete, verified, pending, rejected / correction, missing, expired). */
export function SummaryChips({ s }: { s: Summary201 }) {
    return (
        <div className="f201-summary">
            <span className="f201-chip is-success"><strong>{s.complete}/{s.required}</strong> required complete</span>
            <span className="f201-chip is-success"><strong>{s.verified}</strong> verified</span>
            <span className="f201-chip is-warning"><strong>{s.pending}</strong> pending verification</span>
            <span className="f201-chip is-danger"><strong>{s.rejected + s.correction}</strong> rejected / correction</span>
            <span className="f201-chip is-danger"><strong>{s.missing}</strong> missing</span>
            <span className="f201-chip"><strong>{s.expired}</strong> expired</span>
        </div>
    );
}

/** "Required · Probationary, Regular · when separated · expires" description of a checklist item. */
export function requirementText(t: DocType201, applies = true): string {
    const parts: string[] = [t.requirement];
    if (t.applies_to_contract?.length) parts.push(t.applies_to_contract.join(', '));
    if (t.applies_when === 'Separated') parts.push('upon separation');
    if (t.applies_when === 'Active') parts.push('while employed');
    if (t.allow_multiple) parts.push('several files allowed');
    if (!applies) parts.push('not applicable to this employee');
    return parts.join(' · ');
}

/** One document line: file, dates, status, reason, and its actions. */
export function DocLine({ d, actions, showStatus }: { d: Document201; actions: RowAction[]; showStatus: boolean }) {
    return (
        <div className="f201-doc" data-document={d.id}>
            <div className="f201-doc-info">
                <div className="f201-doc-name">{d.original_filename} <span className="f201-hint">({d.ext.toUpperCase()}, {fileSize(d.file_size)}{d.version_no > 1 ? `, version ${d.version_no}` : ''})</span></div>
                <div className="f201-hint">
                    {d.subtype ? `${d.subtype} · ` : ''}{d.source === 'ESS' ? 'Submitted' : 'Filed by HR'} {phpMjYgiA(d.uploaded_at)}{d.uploaded_by_name ? ` by ${d.uploaded_by_name}` : ''}
                    {d.expires_on ? ` · Expires ${phpFjY(d.expires_on)}` : ''}
                    {d.reviewed_at && d.status !== 'Pending Verification' ? ` · ${d.status} ${phpMjYgiA(d.reviewed_at)}${d.reviewed_by_name ? ` by ${d.reviewed_by_name}` : ''}` : ''}
                </div>
                {showStatus && <div style={{ marginTop: '0.2rem' }}><StatusBadge status={d.status} /></div>}
                {d.reason && (d.status === 'Rejected' || d.status === 'Correction Required') && <div className="f201-reason">Reason: {d.reason}</div>}
                {d.remarks && <div className="f201-hint">Remarks: {d.remarks}</div>}
            </div>
            <RowActions actions={actions} inline={3} />
        </div>
    );
}

export const viewAction = (d: Document201): RowAction => ({ label: 'View', icon: Eye, className: 'btn-201-view', onClick: () => window.open(documents201Service.documentUrl(d.id), '_blank', 'noopener') });
export const downloadAction = (d: Document201): RowAction => ({ label: 'Download', icon: Download, className: 'btn-201-download', onClick: () => { window.location.href = documents201Service.documentUrl(d.id, true); } });
export const historyAction = (item: ChecklistItem, open: (i: ChecklistItem) => void): RowAction | false =>
    (item.documents.length + item.versions.length > 0) && { label: 'History', icon: History, className: 'btn-201-history', onClick: () => open(item) };

/** HR decisions available for a document in its status. */
export function decisionActions(d: Document201, t: DocType201, run: (d: Document201, t: DocType201, decision: Decision) => void, busy: boolean): RowAction[] {
    const s = d.status;
    const a: (RowAction | false)[] = [
        s === 'Pending Verification' && { label: 'Verify', icon: CheckCircle2, tone: 'success', className: 'btn-201-verify', disabled: busy, onClick: () => run(d, t, 'verify') },
        (s === 'Pending Verification' || s === 'Verified') && { label: 'Reject', icon: XCircle, tone: 'danger', className: 'btn-201-reject', disabled: busy, onClick: () => run(d, t, 'reject') },
        (s === 'Pending Verification' || s === 'Verified' || s === 'Expired') && { label: 'Request Correction', icon: FileWarning, tone: 'warning', className: 'btn-201-correction', disabled: busy, onClick: () => run(d, t, 'correction') },
        (s === 'Verified' || s === 'Pending Verification') && { label: 'Mark Expired', icon: CalendarX2, className: 'btn-201-expire', disabled: busy, onClick: () => run(d, t, 'expire') },
        s !== 'Pending Verification' && { label: 'Mark Pending Verification', icon: RotateCcw, className: 'btn-201-pending', disabled: busy, onClick: () => run(d, t, 'pending') },
        { label: 'Mark Missing', icon: FileX2, tone: 'danger', className: 'btn-201-missing', disabled: busy, onClick: () => run(d, t, 'missing') },
    ];
    return a.filter((x): x is RowAction => !!x);
}

const validReason = (v: string) => {
    const t = v.replace(/\s+/g, ' ').trim();
    return t.length < 5 ? 'Please enter at least 5 characters.' : t.length > 500 ? 'Please keep it to 500 characters.' : /[<>]/.test(t) ? 'Please do not use < or > characters.' : '';
};

/**
 * Ask for what a decision needs (confirmation, a reason, an expiration date) and send it.
 * Resolves true when saved. The server checks the permission and the status again.
 */
export async function runDecision(d: Document201, t: DocType201, decision: Decision, employeeName: string): Promise<boolean> {
    let reason = '';
    let expires = '';
    const what = `${esc(t.name)} of <strong>${esc(employeeName)}</strong>`;
    if (decision === 'reject' || decision === 'correction' || decision === 'missing') {
        const spec = {
            reject: { title: 'Reject Document', text: `Reject the ${what}? The employee sees your reason and can submit a new one.`, label: 'Reason for rejection', confirm: 'Reject', ph: 'e.g., The scan is blurry; the name and ID number cannot be read.' },
            correction: { title: 'Request Correction', text: `Ask for a corrected or replacement ${what}? The employee sees your reason.`, label: 'What needs to be corrected', confirm: 'Request Correction', ph: 'e.g., Please upload both pages of the certificate.' },
            missing: { title: 'Mark as Missing', text: `Remove the current ${what} from the 201 file? The file and its history are kept; the document shows as missing.`, label: 'Reason', confirm: 'Mark Missing', ph: 'e.g., Uploaded to the wrong employee.' },
        }[decision];
        const r = await promptText({ title: spec.title, html: `<p>${spec.text}</p>`, label: spec.label, placeholder: spec.ph, confirmText: spec.confirm, danger: true, validate: validReason });
        if (r === null) return false;
        reason = r;
    } else if (decision === 'verify' && t.has_expiry) {
        const r = await promptText({
            title: 'Verify Document', icon: 'question', confirmText: 'Verify',
            html: `<p>Verify the ${what}?</p><p class="f201-hint">Expiration date on file: ${esc(d.expires_on ? phpFjY(d.expires_on) : 'none')}. Enter a date (YYYY-MM-DD) to set or correct it, or leave it blank.</p>`,
            label: 'Expiration date (optional)', placeholder: 'YYYY-MM-DD', maxLength: 10,
            validate: v => (v.trim() === '' || /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? '' : 'Please use the format YYYY-MM-DD.'),
        });
        if (r === null) return false;
        expires = r.trim();
    } else {
        const spec = {
            verify: ['Verify Document', `Verify the ${t.name} of ${employeeName}? The employee is notified.`, 'Verify'],
            expire: ['Mark as Expired', `Mark the ${t.name} of ${employeeName} as expired? The employee is asked for a valid one.`, 'Mark Expired'],
            pending: ['Back to Pending Verification', `Return the ${t.name} of ${employeeName} to Pending Verification?`, 'Mark Pending'],
        }[decision as 'verify' | 'expire' | 'pending'];
        const ok = await confirmDialog({ title: spec[0], paragraphs: [spec[1]], icon: 'question', confirmText: spec[2] });
        if (!ok) return false;
    }
    try {
        const res = await documents201Service.setStatus(d.id, decision, reason, expires);
        await ArchonAlert.success(res.message, { timer: 2000 });
        return true;
    } catch (e) {
        await ArchonAlert.error(e instanceof Error ? e.message : 'The change could not be saved.');
        return false;
    }
}

/**
 * Upload a document for one checklist item. ESS: the employee confirms the document is theirs.
 * HR: optionally verify at once (when allowed). The file is checked here and again by the server.
 */
export function UploadModal({ item, mode, maxMb, canVerify, onClose, onSubmit }: {
    item: ChecklistItem | null;
    mode: 'hr' | 'ess';
    maxMb: number;
    canVerify?: boolean;
    onClose: () => void;
    onSubmit: (f: UploadFields, verify: boolean) => Promise<void>;
}) {
    const [file, setFile] = useState<File | null>(null);
    const [subtype, setSubtype] = useState('');
    const [expires, setExpires] = useState('');
    const [remarks, setRemarks] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [verify, setVerify] = useState(false);
    const [preview, setPreview] = useState('');
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const t = item?.type;

    useEffect(() => {
        setFile(null); setSubtype(''); setExpires(''); setRemarks(''); setConfirm(false); setVerify(!!canVerify); setPreview('');
        if (input.current) input.current.value = '';
    }, [item, canVerify]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const pick = async (f: File | null) => {
        setPreview('');
        setFile(null);
        if (!f) return;
        const err = checkUploadFile(f, maxMb);
        if (err) {
            await ArchonAlert.warning(err);
            if (input.current) input.current.value = '';
            return;
        }
        setFile(f);
        if (!f.name.toLowerCase().endsWith('.pdf')) setPreview(URL.createObjectURL(f));
    };

    const today = new Date().toISOString().slice(0, 10);
    const submit = async () => {
        if (!t || busy) return;
        if (t.subtype_options?.length && !subtype) { await ArchonAlert.warning(`Please choose the type of ${t.name}.`); return; }
        if (!file) { await ArchonAlert.warning('Please choose the file to upload.'); return; }
        if (expires && expires <= today) { await ArchonAlert.warning('The expiration date has already passed. Please upload a document that is still valid.'); return; }
        if (mode === 'ess' && !confirm) { await ArchonAlert.warning('Please confirm that the document belongs to you and the information is accurate.'); return; }
        setBusy(true);
        try {
            await onSubmit({ file, subtype, expires_on: expires, remarks: remarks.trim() }, verify);
        } finally {
            setBusy(false);
        }
    };

    const resubmit = !!item && ['Rejected', 'Correction Required', 'Expired'].includes(item.status) && !t?.allow_multiple;
    return (
        <Modal open={!!item} onClose={() => { if (!busy) onClose(); }} zIndex={1200}
            title={<><Icon as={Upload} /> {resubmit ? 'Resubmit' : 'Upload'}: {t?.name ?? ''}</>}
            footer={<>
                <button className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button>
                <button className="btn btn-primary" id="doc201UploadSubmit" disabled={busy || !file || (mode === 'ess' && !confirm)} aria-busy={busy} onClick={() => void submit()}>
                    <Icon as={Upload} /> {busy ? 'Uploading...' : mode === 'ess' ? 'Submit for Verification' : 'Upload'}
                </button>
            </>}>
            {t && <div className="f201-form">
                {item && (item.status === 'Rejected' || item.status === 'Correction Required') && item.documents[0]?.reason && (
                    <p className="f201-reason" style={{ marginTop: 0 }}>HR feedback: {item.documents[0].reason}</p>
                )}
                {t.description && <p className="f201-hint" style={{ marginTop: 0 }}>{t.description}</p>}
                {!!t.subtype_options?.length && (
                    <div className="form-group">
                        <label htmlFor="doc201Subtype">Type {req}</label>
                        <select className="form-input" id="doc201Subtype" value={subtype} disabled={busy} onChange={e => setSubtype(e.target.value)}>
                            <option value="">Select&hellip;</option>
                            {t.subtype_options.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                    </div>
                )}
                <div className="form-group">
                    <label htmlFor="doc201File">File (PDF, JPG or PNG, max {maxMb} MB) {req}</label>
                    <input ref={input} type="file" className="form-input" id="doc201File" disabled={busy} accept={UPLOAD_ACCEPT} onChange={e => void pick(e.target.files?.[0] ?? null)} />
                    {file && <span className="f201-hint">Selected: {file.name} ({fileSize(file.size)})</span>}
                    {preview && <img src={preview} alt="Preview of the selected file" className="f201-preview" />}
                </div>
                {t.has_expiry && (
                    <div className="form-group">
                        <label htmlFor="doc201Expires">Expiration date (if the document has one)</label>
                        <input type="date" className="form-input" id="doc201Expires" min={today} value={expires} disabled={busy} onChange={e => setExpires(e.target.value)} />
                    </div>
                )}
                <div className="form-group">
                    <label htmlFor="doc201Remarks">Remarks (optional)</label>
                    <textarea className="form-input" id="doc201Remarks" rows={2} maxLength={500} value={remarks} disabled={busy} onChange={e => setRemarks(e.target.value)} />
                </div>
                {mode === 'ess' && (
                    <label className="f201-check">
                        <input type="checkbox" id="doc201Confirm" checked={confirm} disabled={busy} onChange={e => setConfirm(e.target.checked)} />
                        <span>I confirm that this document belongs to me and that the information on it is accurate.</span>
                    </label>
                )}
                {mode === 'hr' && canVerify && (
                    <label className="f201-check">
                        <input type="checkbox" id="doc201Verify" checked={verify} disabled={busy} onChange={e => setVerify(e.target.checked)} />
                        <span>Mark as verified now (I checked this document).</span>
                    </label>
                )}
                {item && !t.allow_multiple && item.documents.length > 0 && (
                    <p className="f201-hint">The current file is kept as an earlier version with its history.</p>
                )}
            </div>}
        </Modal>
    );
}

/** Every submission (current and earlier versions) of a checklist item with its decisions. */
export function HistoryModal({ item, onClose, canOpen = true }: { item: ChecklistItem | null; onClose: () => void; canOpen?: boolean }) {
    const docs = item ? [...item.documents, ...item.versions].sort((a, b) => (a.uploaded_at < b.uploaded_at ? 1 : a.uploaded_at > b.uploaded_at ? -1 : b.id - a.id)) : [];
    return (
        <Modal open={!!item} onClose={onClose} zIndex={1200} title={<><Icon as={History} /> History: {item?.type.name ?? ''}</>}
            footer={<button className="btn btn-outline" onClick={onClose}>Close</button>}>
            {!docs.length ? <p className="f201-empty">No submissions yet.</p> : (
                <ul className="f201-history">
                    {docs.map(d => (
                        <li key={d.id}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <span><strong>Version {d.version_no}</strong> &middot; <span className="f201-doc-name">{d.original_filename}</span> <StatusBadge status={d.status} />
                                    {!d.is_current && <span className="f201-hint"> (earlier version)</span>}</span>
                                {canOpen && <a href={documents201Service.documentUrl(d.id)} target="_blank" rel="noopener" className="btn btn-sm btn-outline"><Icon as={Eye} /> View</a>}
                            </div>
                            <ul>
                                {(d.history ?? []).map((h, i) => (
                                    <li key={i}><Badge variant={HISTORY_BADGE[h.action] ?? 'badge-secondary'}>{h.action}</Badge> {phpMjYgiA(h.at)}{h.by ? ` · ${h.by}` : ''}
                                        {h.reason && <div className="f201-hint">Reason: {h.reason}</div>}</li>
                                ))}
                            </ul>
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    );
}
