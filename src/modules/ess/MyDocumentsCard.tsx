import { useState } from 'react';
import { Download, Eye, FileCheck2, FolderOpen, Upload } from 'lucide-react';
import Icon from '../../components/Icon';
import RowActions from '../../components/RowActions';
import { Badge, EmptyRow, PageState } from '../../components/ui';
import { usePageData } from '../../hooks/usePageData';
import { documents201Service, type ChecklistItem, type UploadFields } from '../../services/documents201Service';
import { ArchonAlert } from '../../utils/alerts';
import { phpFjY, phpMjYgiA } from '../../utils/format';
import { DocLine, HistoryModal, StatusBadge, SummaryChips, UploadModal, downloadAction, hint, historyAction, requirementText, viewAction } from '../records/Doc201Shared';

/** What the employee should do next for a checklist item. */
function nextStep(item: ChecklistItem): string {
    switch (item.status) {
        case 'Missing': return item.can_upload ? 'Please submit this document.' : 'HR will add this document.';
        case 'Pending Verification': return 'HR is verifying this document.';
        case 'Rejected': return item.can_upload ? 'Not accepted: please submit a new one.' : 'Not accepted: HR will follow up.';
        case 'Correction Required': return item.can_upload ? 'HR asked for a corrected or replacement document.' : 'HR will follow up.';
        case 'Expired': return item.can_upload ? 'Expired: please submit a valid one.' : 'Expired: HR will follow up.';
        default: return '';
    }
}

/**
 * Profile > My Document: the employee's own fully signed employment contract(s) and My 201 File: the
 * documents of their 201 file that employees may see, by category, with status, HR feedback, upload /
 * resubmission and history. Everything comes from the signed-in account; no employee is chosen here,
 * and the server decides which documents are shown and which may be uploaded.
 */
export default function MyDocumentsCard() {
    const { data, loading, error, retry, reload } = usePageData(documents201Service.myDocuments);
    const [uploading, setUploading] = useState<ChecklistItem | null>(null);
    const [history, setHistory] = useState<ChecklistItem | null>(null);

    const submit = async (f: UploadFields) => {
        if (!uploading) return;
        try {
            const r = await documents201Service.submit(uploading.type.id, f);
            setUploading(null);
            await ArchonAlert.success(r.message, { title: 'Document Submitted' });
            await reload();
        } catch (e) {
            await ArchonAlert.error(e instanceof Error ? e.message : 'Your document could not be submitted.', { title: 'Upload Failed' });
        }
    };

    return (
        <div className="card hover-card" id="myDocumentsCard">
            <div className="card-header">
                <div>
                    <h3 className="card-title"><Icon as={FolderOpen} /> My Documents</h3>
                    <p className="card-subtitle">Your employment contract and your 201 file. Only you and authorized HR personnel can open your documents.</p>
                </div>
            </div>
            <div className="card-body">
                <PageState loading={loading} error={error} onRetry={retry} />
                {data && !data.employee && <p style={hint}>Your account is not linked to an employee record. Please contact HR.</p>}
                {data?.employee && <>
                    <h4 className="modal-section-title"><Icon as={FileCheck2} /> My Employment Contract</h4>
                    <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
                        <table className="data-table" id="myContractsTable">
                            <thead><tr><th>Contract</th><th>Position</th><th>Employment Status</th><th>Date of Employment</th><th>Signed by You</th><th>Signed by the Company</th><th>Status</th><th className="actions-col">Actions</th></tr></thead>
                            <tbody>
                                {!data.contracts.length ? <EmptyRow colSpan={8}>No fully signed employment contract yet. It appears here once you and the company have signed it and your hiring is confirmed.</EmptyRow>
                                    : data.contracts.map(c => (
                                        <tr key={c.id} data-contract={c.id}>
                                            <td style={{ whiteSpace: 'nowrap' }}><strong>{c.contract_no}</strong><div style={hint}>Version {c.version}</div></td>
                                            <td>{c.position}<div style={hint}>{c.department}</div></td>
                                            <td>{c.employment_status}{c.end_date ? <div style={hint}>until {phpFjY(c.end_date)}</div> : null}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{phpFjY(c.start_date)}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{phpMjYgiA(c.employee_signed_at)}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{phpMjYgiA(c.company_signed_at)}<div style={hint}>{c.company_signer}</div></td>
                                            <td><Badge variant={c.is_current ? 'badge-success' : 'badge-secondary'}>{c.is_current ? 'Fully Signed (current)' : c.status}</Badge></td>
                                            <td className="actions-col">
                                                <RowActions actions={[
                                                    { label: 'View', icon: Eye, className: 'btn-my-contract-view', disabled: !c.has_final_pdf, onClick: () => window.open(documents201Service.contractUrl(c.id), '_blank', 'noopener') },
                                                    { label: 'Download', icon: Download, className: 'btn-my-contract-download', disabled: !c.has_final_pdf, onClick: () => { window.location.href = documents201Service.contractUrl(c.id, true); } },
                                                ]} />
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>

                    <h4 className="modal-section-title"><Icon as={FolderOpen} /> My 201 File</h4>
                    <SummaryChips s={data.summary} />
                    {!data.categories.length && <p className="f201-empty">No 201 file documents are available yet.</p>}
                    {data.categories.map(cat => (
                        <div className="f201-category" key={cat.id} data-category={cat.id}>
                            <h5 style={{ margin: '0.75rem 0 0.5rem', fontSize: '0.9rem' }}>{cat.name}</h5>
                            <div style={{ overflowX: 'auto' }}>
                                <table className="data-table my-201-table">
                                    <thead><tr><th style={{ minWidth: 170 }}>Document</th><th>Status</th><th style={{ minWidth: 240 }}>My Files</th><th className="actions-col">Actions</th></tr></thead>
                                    <tbody>
                                        {cat.items.map(item => (
                                            <tr key={item.type.id} data-type={item.type.code}>
                                                <td><div className="f201-item-name">{item.type.name}</div><div className="f201-hint">{requirementText(item.type)}</div>
                                                    {item.type.description && <div className="f201-hint">{item.type.description}</div>}</td>
                                                <td><StatusBadge status={item.status} />{nextStep(item) && <div className="f201-hint" style={{ marginTop: '0.2rem' }}>{nextStep(item)}</div>}</td>
                                                <td>
                                                    {!item.documents.length ? <span className="f201-empty">No file yet.</span> : (
                                                        <div className="f201-docs">
                                                            {item.documents.map(d => <DocLine key={d.id} d={d} showStatus={item.type.allow_multiple} actions={[viewAction(d), downloadAction(d)]} />)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="actions-col"><RowActions actions={[
                                                    item.can_upload && { label: ['Rejected', 'Correction Required', 'Expired'].includes(item.status) && !item.type.allow_multiple ? 'Resubmit' : 'Upload',
                                                        icon: Upload, tone: 'primary', className: 'btn-my-201-upload', onClick: () => setUploading(item) },
                                                    historyAction(item, setHistory),
                                                ]} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </>}
            </div>
            <UploadModal item={uploading} mode="ess" maxMb={data?.max_upload_mb ?? 5} onClose={() => setUploading(null)} onSubmit={f => submit(f)} />
            <HistoryModal item={history} onClose={() => setHistory(null)} />
        </div>
    );
}
