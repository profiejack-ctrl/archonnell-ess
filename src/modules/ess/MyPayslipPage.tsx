import { useEffect, useState, useTransition } from 'react';
import {
    Download,
    Eye,
    Printer,
    ArrowLeftRight,
    Calendar,
    ShieldCheck,
    CheckCircle2,
    Info,
    X,
    FileSpreadsheet,
    CreditCard,
} from 'lucide-react';
import { Page, PageHeader } from '../../components/ui';
import { payrollService, type PayslipListItem, type PayslipDetail, type PayslipComparison } from '../../services/payrollService';
import { ArchonAlert } from '../../utils/alerts';
import logoUrl from '../../assets/img/LOGO.png';
import '../../styles/payslip.css';

export default function MyPayslipPage() {
    const [payslips, setPayslips] = useState<PayslipListItem[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [detail, setDetail] = useState<PayslipDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Comparison state
    const [compareModalOpen, setCompareModalOpen] = useState(false);
    const [compareIdA, setCompareIdA] = useState<number | null>(null);
    const [compareIdB, setCompareIdB] = useState<number | null>(null);
    const [comparison, setComparison] = useState<PayslipComparison | null>(null);
    const [compareLoading, setCompareLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [, startTransition] = useTransition();

    // 1. Load available released payslips for the authenticated employee
    useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError(null);

        payrollService.getMyPayslips()
            .then(data => {
                if (!mounted) return;
                setPayslips(data);
                if (data.length > 0) {
                    setSelectedId(data[0].id);
                }
            })
            .catch(err => {
                if (!mounted) return;
                setError(err instanceof Error ? err.message : 'Failed to load payslips.');
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });

        return () => { mounted = false; };
    }, []);

    // 2. Load detail when selectedId changes
    useEffect(() => {
        if (!selectedId) {
            setDetail(null);
            return;
        }

        let mounted = true;
        setDetailLoading(true);

        payrollService.getMyPayslipDetail(selectedId)
            .then(data => {
                if (mounted) setDetail(data);
            })
            .catch(err => {
                if (mounted) setError(err instanceof Error ? err.message : 'Failed to load payslip detail.');
            })
            .finally(() => {
                if (mounted) setDetailLoading(false);
            });

        return () => { mounted = false; };
    }, [selectedId]);

    // Handle period selection
    const handlePeriodChange = (idStr: string) => {
        const id = parseInt(idStr, 10);
        if (!isNaN(id)) {
            startTransition(() => {
                setSelectedId(id);
            });
        }
    };

    // Open comparison modal
    const openComparison = () => {
        if (payslips.length >= 2) {
            setCompareIdA(payslips[1].id);
            setCompareIdB(payslips[0].id);
            loadComparison(payslips[1].id, payslips[0].id);
        } else if (payslips.length === 1) {
            setCompareIdA(payslips[0].id);
            setCompareIdB(payslips[0].id);
            loadComparison(payslips[0].id, payslips[0].id);
        }
        setCompareModalOpen(true);
    };

    const loadComparison = async (idA: number, idB: number) => {
        setCompareLoading(true);
        try {
            const cmp = await payrollService.compareMyPayslips(idA, idB);
            setComparison(cmp);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to compare payslips.');
        } finally {
            setCompareLoading(false);
        }
    };

    const handleCompareChangeA = (newIdA: number) => {
        setCompareIdA(newIdA);
        if (compareIdB) loadComparison(newIdA, compareIdB);
    };

    const handleCompareChangeB = (newIdB: number) => {
        setCompareIdB(newIdB);
        if (compareIdA) loadComparison(compareIdA, newIdB);
    };

    const handleDownloadPdf = async () => {
        if (!detail) return;
        setDownloading(true);
        try {
            const url = payrollService.getPdfUrl(detail.payroll.id, true);
            const res = await fetch(url, { credentials: 'include' });
            if (!res.ok) {
                const errText = await res.text().catch(() => '');
                throw new Error(errText || `Server returned HTTP ${res.status}`);
            }
            const blob = await res.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            const periodSlug = (detail.payroll.period_name || 'Period').replace(/[^a-zA-Z0-9_-]/g, '_');
            const empCode = detail.employee.employee_no || detail.payroll.payslip_no;
            a.download = `Payslip_${periodSlug}_${empCode}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);
            ArchonAlert.success('Official payslip PDF has been downloaded successfully.');
        } catch (err) {
            ArchonAlert.error(err instanceof Error ? err.message : 'Unable to download payslip PDF.');
        } finally {
            setDownloading(false);
        }
    };

    const handleViewPdf = () => {
        if (!detail) return;
        window.open(payrollService.getPdfUrl(detail.payroll.id, false), '_blank', 'noopener');
    };

    const handlePrint = () => {
        if (!detail || detailLoading) return;
        const oldTitle = document.title;
        const periodSlug = (detail.payroll.period_name || 'Period').replace(/[/\\?%*:|"<>]/g, '-');
        const empName = (detail.employee.full_name || 'Employee').replace(/[/\\?%*:|"<>]/g, '-');
        document.title = `Payslip - ${empName} - ${periodSlug}`;
        window.print();
        setTimeout(() => {
            document.title = oldTitle;
        }, 1000);
    };

    const fmtMoney = (amount: number) => `₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtDate = (dStr: string) => new Date(dStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    if (loading) {
        return (
            <Page id="my-payslip">
                <PageHeader title="My Payslip" subtitle="View and manage your compensation summaries, earnings, and statutory deductions" />
                <div className="chart-state-box" style={{ minHeight: 320 }}>
                    <div className="chart-spinner"></div>
                    <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading official payroll records...</p>
                </div>
            </Page>
        );
    }

    if (error && payslips.length === 0) {
        return (
            <Page id="my-payslip">
                <PageHeader title="My Payslip" subtitle="View and manage your compensation summaries, earnings, and statutory deductions" />
                <div className="card" style={{ padding: '2.5rem', textAlign: 'center' }}>
                    <Info size={44} style={{ color: 'var(--danger)', margin: '0 auto 1rem' }} />
                    <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>Unable to Load Payslips</h3>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: 480, margin: '0 auto' }}>{error}</p>
                </div>
            </Page>
        );
    }

    if (payslips.length === 0) {
        return (
            <Page id="my-payslip">
                <PageHeader title="My Payslip" subtitle="View and manage your compensation summaries, earnings, and statutory deductions" />
                <div className="card" style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
                    <FileSpreadsheet size={54} style={{ color: 'var(--primary)', opacity: 0.5, margin: '0 auto 1.25rem' }} />
                    <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-primary)' }}>No Released Payslips Available</h3>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: 460, margin: '0 auto' }}>
                        Your official payslip will be accessible here once the payroll cutoff has been finalized and released by HR &amp; Payroll.
                    </p>
                </div>
            </Page>
        );
    }

    return (
        <Page id="my-payslip">
            <PageHeader title="My Payslip" subtitle="View and manage your compensation summaries, earnings, and statutory deductions" />

            <div className="payslip-page-container">
                {/* 1. Control Toolbar */}
                <div className="payslip-toolbar">
                    <div className="payslip-selector-group">
                        <label htmlFor="period-selector" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            <Calendar size={15} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                            Payroll Period:
                        </label>
                        <select
                            id="period-selector"
                            className="payslip-select"
                            value={selectedId ?? ''}
                            onChange={e => handlePeriodChange(e.target.value)}
                        >
                            {payslips.map(p => (
                                <option key={p.id} value={p.id}>
                                    {p.period_name} ({fmtDate(p.period_start)} – {fmtDate(p.period_end)}) &middot; Pay Date: {fmtDate(p.pay_date)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="payslip-actions-group">
                        {payslips.length >= 2 && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={openComparison}
                                title="Compare salary and deductions between periods"
                            >
                                <ArrowLeftRight size={15} style={{ marginRight: 6 }} />
                                Compare Periods
                            </button>
                        )}
                        <button
                            type="button"
                            id="payslipPrintBtn"
                            className="btn btn-secondary"
                            onClick={handlePrint}
                            disabled={detailLoading || !detail}
                            title="Print current payslip"
                            data-tooltip="Print official company payslip on A4 paper"
                        >
                            <Printer size={15} style={{ marginRight: 6 }} />
                            Print
                        </button>
                        {detail && (
                            <>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleViewPdf}
                                    title="Open PDF preview in new tab"
                                >
                                    <Eye size={15} style={{ marginRight: 6 }} />
                                    View PDF
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={handleDownloadPdf}
                                    disabled={downloading}
                                    title="Download printable official PDF copy"
                                >
                                    <Download size={15} style={{ marginRight: 6 }} />
                                    {downloading ? 'Downloading...' : 'Download PDF'}
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {detailLoading && (
                    <div className="chart-state-box" style={{ minHeight: 240, background: 'var(--bg-card)', borderRadius: 12 }}>
                        <div className="chart-spinner"></div>
                        <p style={{ marginTop: '0.8rem', color: 'var(--text-muted)' }}>Retrieving finalized payslip details...</p>
                    </div>
                )}

                {/* 2. Official Payslip Sheet */}
                {!detailLoading && detail && (
                    <div className="payslip-sheet">
                        {/* Document Header */}
                        <div className="payslip-doc-header">
                            <div className="payslip-doc-company">
                                <img src={logoUrl} alt="Archon Nell Incorporated" className="payslip-doc-logo" />
                                <div>
                                    <h2 className="payslip-doc-company-name">{detail.company.name}</h2>
                                    <div className="payslip-doc-company-meta">
                                        {detail.company.address}
                                        <br />
                                        TIN: <strong>{detail.company.tin}</strong> &bull; {detail.company.contact}
                                    </div>
                                </div>
                            </div>
                            <div className="payslip-doc-details">
                                <h1 className="payslip-doc-title">EMPLOYEE PAYSLIP</h1>
                                <div className="payslip-doc-ref-row">
                                    <span className="payslip-doc-ref-label">Reference No:</span>
                                    <span className="payslip-doc-ref-val">{detail.payroll.payslip_no}</span>
                                </div>
                                <div className="payslip-doc-ref-row">
                                    <span className="payslip-doc-ref-label">Payroll Period:</span>
                                    <span className="payslip-doc-ref-val">
                                        {fmtDate(detail.payroll.period_start)} – {fmtDate(detail.payroll.period_end)}
                                    </span>
                                </div>
                                <div className="payslip-doc-ref-row">
                                    <span className="payslip-doc-ref-label">Pay Date:</span>
                                    <span className="payslip-doc-ref-val">{fmtDate(detail.payroll.pay_date)}</span>
                                </div>
                                <div className="payslip-doc-status-badge">
                                    <CheckCircle2 size={12} />
                                    <span>{detail.payroll.status}</span>
                                </div>
                            </div>
                        </div>

                        {/* Section 1: Employee Information */}
                        <div className="payslip-doc-section">
                            <div className="payslip-doc-section-title">Employee Information</div>
                            <div className="payslip-doc-emp-grid">
                                <div className="payslip-doc-emp-col">
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Employee Full Name</span>
                                        <span className="payslip-doc-field-val">{detail.employee.full_name}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Employee ID</span>
                                        <span className="payslip-doc-field-val mono">{detail.employee.employee_no}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Department</span>
                                        <span className="payslip-doc-field-val">{detail.employee.department}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Position</span>
                                        <span className="payslip-doc-field-val">{detail.employee.position}</span>
                                    </div>
                                </div>
                                <div className="payslip-doc-emp-col">
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Employment Status</span>
                                        <span className="payslip-doc-field-val">{detail.employee.employment_status}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Payroll Frequency</span>
                                        <span className="payslip-doc-field-val">{detail.payroll.pay_frequency}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Basic Monthly Salary</span>
                                        <span className="payslip-doc-field-val">{fmtMoney(detail.payroll.monthly_basic_salary)}</span>
                                    </div>
                                    <div className="payslip-doc-field">
                                        <span className="payslip-doc-field-label">Disbursement Account</span>
                                        <span className="payslip-doc-field-val">
                                            {detail.employee.bank_name} ({detail.employee.bank_account_no || 'On File'})
                                        </span>
                                    </div>
                                </div>
                            </div>
                            {/* Statutory IDs Strip */}
                            <div className="payslip-doc-id-strip">
                                <span>TIN: <strong>{detail.employee.tin || 'N/A'}</strong></span>
                                <span>SSS: <strong>{detail.employee.sss_no || 'N/A'}</strong></span>
                                <span>PhilHealth: <strong>{detail.employee.philhealth_no || 'N/A'}</strong></span>
                                <span>Pag-IBIG: <strong>{detail.employee.pagibig_no || 'N/A'}</strong></span>
                            </div>
                        </div>

                        {/* Section 2: Earnings and Deductions (Side by Side) */}
                        <div className="payslip-doc-tables-split">
                            {/* Earnings Section */}
                            <div className="payslip-doc-table-block">
                                <div className="payslip-doc-table-heading">
                                    <span>Earnings</span>
                                    <span>Amount (PHP)</span>
                                </div>
                                <table className="payslip-doc-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '45%' }}>Description</th>
                                            <th style={{ width: '25%', textAlign: 'center' }}>Qty / Rate</th>
                                            <th style={{ width: '30%', textAlign: 'right' }}>Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {detail.earnings.map(e => {
                                            const subInfo = (e.quantity && e.quantity > 0)
                                                ? `${e.quantity} ${e.unit || 'hrs'}${e.rate ? ` @ ₱${e.rate.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : ''}`
                                                : (e.details || '—');
                                            return (
                                                <tr key={e.id}>
                                                    <td>
                                                        <div className="payslip-doc-item-title">{e.item_name}</div>
                                                        {e.details && !e.quantity && (
                                                            <div className="payslip-doc-item-sub">{e.details}</div>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                        {subInfo}
                                                    </td>
                                                    <td className="payslip-doc-amount">{fmtMoney(e.amount)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="payslip-doc-table-total">
                                            <td colSpan={2}>TOTAL GROSS EARNINGS</td>
                                            <td className="payslip-doc-amount text-success">{fmtMoney(detail.payroll.gross_pay)}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Deductions Section */}
                            <div className="payslip-doc-table-block">
                                <div className="payslip-doc-table-heading">
                                    <span>Deductions</span>
                                    <span>Amount (PHP)</span>
                                </div>
                                <table className="payslip-doc-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '45%' }}>Description</th>
                                            <th style={{ width: '25%' }}>Basis / Details</th>
                                            <th style={{ width: '30%', textAlign: 'right' }}>Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {detail.deductions.map(d => (
                                            <tr key={d.id}>
                                                <td>
                                                    <div className="payslip-doc-item-title">{d.item_name}</div>
                                                </td>
                                                <td>
                                                    <div className="payslip-doc-item-sub">{d.details || 'Statutory'}</div>
                                                </td>
                                                <td className="payslip-doc-amount text-danger">{fmtMoney(d.amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="payslip-doc-table-total">
                                            <td colSpan={2}>TOTAL DEDUCTIONS</td>
                                            <td className="payslip-doc-amount text-danger">{fmtMoney(detail.payroll.total_deductions)}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>

                        {/* Section 3: Prominent Financial Summary (Gross, Deductions, and Large Net Pay) */}
                        <div className="payslip-doc-summary-card">
                            <div className="payslip-doc-summary-col">
                                <span className="payslip-doc-summary-label">Total Gross Earnings</span>
                                <span className="payslip-doc-summary-value text-success">{fmtMoney(detail.payroll.gross_pay)}</span>
                            </div>
                            <div className="payslip-doc-summary-col">
                                <span className="payslip-doc-summary-label">Total Deductions</span>
                                <span className="payslip-doc-summary-value text-danger">{fmtMoney(detail.payroll.total_deductions)}</span>
                            </div>
                            <div className="payslip-doc-summary-net">
                                <div className="payslip-doc-net-badge">NET TAKE-HOME PAY</div>
                                <div className="payslip-doc-net-amount">{fmtMoney(detail.payroll.net_pay)}</div>
                                <div className="payslip-doc-net-period">{detail.payroll.period_name}</div>
                            </div>
                        </div>

                        {/* Section 4: Tax and Contribution Details (Compact Structured Grid) */}
                        <div className="payslip-doc-details-grid">
                            {/* Philippine Statutory Contributions Card */}
                            <div className="payslip-doc-card">
                                <div className="payslip-doc-card-title">
                                    <ShieldCheck size={14} />
                                    <span>Philippine Statutory Contributions</span>
                                </div>
                                <table className="payslip-doc-compact-table">
                                    <thead>
                                        <tr>
                                            <th>Agency</th>
                                            <th style={{ textAlign: 'right' }}>Employee Share</th>
                                            <th style={{ textAlign: 'right' }}>Employer Share</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td><strong>SSS</strong> (Social Security)</td>
                                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtMoney(detail.payroll.government_contributions.sss_ee)}</td>
                                            <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{fmtMoney(detail.payroll.government_contributions.sss_er)}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>PhilHealth</strong> (Health Insurance)</td>
                                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtMoney(detail.payroll.government_contributions.philhealth_ee)}</td>
                                            <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{fmtMoney(detail.payroll.government_contributions.philhealth_er)}</td>
                                        </tr>
                                        <tr>
                                            <td><strong>Pag-IBIG</strong> (HDMF Savings)</td>
                                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtMoney(detail.payroll.government_contributions.pagibig_ee)}</td>
                                            <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{fmtMoney(detail.payroll.government_contributions.pagibig_er)}</td>
                                        </tr>
                                        <tr className="compact-total-row">
                                            <td>Total Contributions</td>
                                            <td style={{ textAlign: 'right', color: 'var(--primary)' }}>{fmtMoney(detail.payroll.government_contributions.total_ee)}</td>
                                            <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{fmtMoney(detail.payroll.government_contributions.total_er)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                                <div className="payslip-doc-card-note">
                                    * Employer contributions are paid directly by the company and are not deducted from salary.
                                </div>
                            </div>

                            {/* BIR Withholding Tax & YTD Summary Card */}
                            <div className="payslip-doc-card">
                                <div className="payslip-doc-card-title">
                                    <CreditCard size={14} />
                                    <span>Tax &amp; Cumulative YTD Summary</span>
                                </div>
                                <table className="payslip-doc-compact-table">
                                    <tbody>
                                        <tr>
                                            <td style={{ color: 'var(--text-secondary)' }}>Taxable Compensation</td>
                                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtMoney(detail.payroll.tax.taxable_compensation)}</td>
                                        </tr>
                                        <tr>
                                            <td style={{ color: 'var(--text-secondary)' }}>Non-Taxable Earnings / Exclusions</td>
                                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtMoney(detail.payroll.tax.nontaxable_compensation)}</td>
                                        </tr>
                                        <tr>
                                            <td style={{ color: 'var(--text-secondary)' }}>Applicable Tax Bracket</td>
                                            <td style={{ textAlign: 'right', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{detail.payroll.tax.bracket_label}</td>
                                        </tr>
                                        <tr style={{ borderTop: '1px solid var(--border)' }}>
                                            <td><strong>Income Tax Withheld</strong></td>
                                            <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--danger)' }}>{fmtMoney(detail.payroll.tax.withholding_tax)}</td>
                                        </tr>
                                    </tbody>
                                </table>

                                {/* Compact YTD Strip */}
                                <div className="payslip-doc-ytd-strip">
                                    <div className="payslip-doc-ytd-item">
                                        <span className="ytd-lbl">YTD Gross</span>
                                        <span className="ytd-val">{fmtMoney(detail.payroll.ytd.gross)}</span>
                                    </div>
                                    <div className="payslip-doc-ytd-item">
                                        <span className="ytd-lbl">YTD Taxable</span>
                                        <span className="ytd-val">{fmtMoney(detail.payroll.ytd.taxable)}</span>
                                    </div>
                                    <div className="payslip-doc-ytd-item">
                                        <span className="ytd-lbl">YTD Tax</span>
                                        <span className="ytd-val text-danger">{fmtMoney(detail.payroll.ytd.withholding_tax)}</span>
                                    </div>
                                    <div className="payslip-doc-ytd-item">
                                        <span className="ytd-lbl">YTD Net</span>
                                        <span className="ytd-val text-success">{fmtMoney(detail.payroll.ytd.net)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 5: Payroll Notes if any */}
                        {detail.payroll.payroll_notes && (
                            <div className="payslip-doc-notes">
                                <strong>Payroll Notes / Remarks:</strong> {detail.payroll.payroll_notes}
                            </div>
                        )}

                        {/* Section 6: Corporate Signatures & Disclaimer Footer */}
                        <div className="payslip-doc-footer-signatures">
                            <div className="payslip-doc-sig">
                                <div className="payslip-doc-sig-space"></div>
                                <div className="payslip-doc-sig-line"></div>
                                <div className="payslip-doc-sig-name">HR / PAYROLL DEPARTMENT</div>
                                <div className="payslip-doc-sig-role">Prepared &amp; Verified Official Payroll</div>
                            </div>
                            <div className="payslip-doc-sig">
                                <div className="payslip-doc-sig-space"></div>
                                <div className="payslip-doc-sig-line"></div>
                                <div className="payslip-doc-sig-name">{detail.employee.full_name}</div>
                                <div className="payslip-doc-sig-role">Employee Acknowledgment</div>
                            </div>
                        </div>

                        <div className="payslip-doc-confidential">
                            This document contains confidential employee payroll information. Official copy generated by Archon Nell HRMS.
                        </div>
                    </div>
                )}

                {/* 3. Period Comparison Modal */}
                {compareModalOpen && (
                    <div className="comparison-modal-overlay" onClick={() => setCompareModalOpen(false)}>
                        <div className="comparison-modal-dialog" onClick={e => e.stopPropagation()}>
                            <div className="comparison-modal-header">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <ArrowLeftRight size={18} style={{ color: 'var(--primary)' }} />
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                                        Payroll Period Comparison
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setCompareModalOpen(false)}
                                    style={{ padding: '0.3rem 0.5rem' }}
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            <div className="comparison-modal-body">
                                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <div style={{ flex: 1, minWidth: 220 }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
                                            Period A (Baseline):
                                        </label>
                                        <select
                                            className="payslip-select"
                                            style={{ width: '100%' }}
                                            value={compareIdA ?? ''}
                                            onChange={e => handleCompareChangeA(Number(e.target.value))}
                                        >
                                            {payslips.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.period_name} ({fmtDate(p.pay_date)})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div style={{ flex: 1, minWidth: 220 }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
                                            Period B (Target):
                                        </label>
                                        <select
                                            className="payslip-select"
                                            style={{ width: '100%' }}
                                            value={compareIdB ?? ''}
                                            onChange={e => handleCompareChangeB(Number(e.target.value))}
                                        >
                                            {payslips.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.period_name} ({fmtDate(p.pay_date)})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {compareLoading && (
                                    <div className="chart-state-box" style={{ minHeight: 180 }}>
                                        <div className="chart-spinner"></div>
                                    </div>
                                )}

                                {!compareLoading && comparison && (
                                    <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                                        <table className="payslip-data-table" style={{ margin: 0 }}>
                                            <thead>
                                                <tr>
                                                    <th>Payroll Component</th>
                                                    <th style={{ textAlign: 'right' }}>{comparison.period_a.period_name}</th>
                                                    <th style={{ textAlign: 'right' }}>{comparison.period_b.period_name}</th>
                                                    <th style={{ textAlign: 'right' }}>Variance (PHP)</th>
                                                    <th style={{ textAlign: 'right' }}>Change (%)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {[
                                                    { key: 'basic_pay', label: 'Basic Salary' },
                                                    { key: 'overtime_pay', label: 'Overtime Pay' },
                                                    { key: 'allowances_nontaxable', label: 'Non-Taxable Allowances' },
                                                    { key: 'gross_pay', label: 'Gross Earnings', bold: true },
                                                    { key: 'sss_ee', label: 'SSS (Employee Share)' },
                                                    { key: 'philhealth_ee', label: 'PhilHealth (Employee Share)' },
                                                    { key: 'pagibig_ee', label: 'Pag-IBIG (Employee Share)' },
                                                    { key: 'withholding_tax', label: 'Withholding Tax' },
                                                    { key: 'total_deductions', label: 'Total Deductions', bold: true },
                                                    { key: 'net_pay', label: 'Net Take-Home Pay', highlight: true },
                                                ].map(row => {
                                                    const m = comparison.comparison[row.key];
                                                    if (!m) return null;
                                                    const isDiff = m.diff !== 0;
                                                    const isPos = m.diff > 0;
                                                    return (
                                                        <tr
                                                            key={row.key}
                                                            style={{
                                                                background: row.highlight
                                                                    ? 'var(--bg-secondary)'
                                                                    : undefined,
                                                                fontWeight: row.bold || row.highlight ? 700 : 400,
                                                            }}
                                                        >
                                                            <td>
                                                                {row.label}
                                                                {row.highlight && (
                                                                    <span style={{ fontSize: '0.7rem', color: 'var(--primary)', marginLeft: 6 }}>
                                                                        (Final Pay)
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td style={{ textAlign: 'right' }}>{fmtMoney(m.period_a)}</td>
                                                            <td style={{ textAlign: 'right' }}>{fmtMoney(m.period_b)}</td>
                                                            <td style={{ textAlign: 'right' }}>
                                                                <span className={isDiff ? (isPos ? 'diff-positive' : 'diff-negative') : 'diff-neutral'}>
                                                                    {isDiff ? (isPos ? `+${fmtMoney(m.diff)}` : `-${fmtMoney(Math.abs(m.diff))}`) : '₱0.00'}
                                                                </span>
                                                            </td>
                                                            <td style={{ textAlign: 'right' }}>
                                                                <span className={isDiff ? (isPos ? 'diff-positive' : 'diff-negative') : 'diff-neutral'}>
                                                                    {isDiff ? (isPos ? `+${m.pct}%` : `${m.pct}%`) : '0.0%'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Page>
    );
}
