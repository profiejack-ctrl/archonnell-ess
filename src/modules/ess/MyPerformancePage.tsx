import { useState, useEffect, useMemo } from 'react';
import {
    Award,
    CheckCircle,
    FileText,
    Printer,
    Eye,
    Send,
    AlertTriangle,
    Target,
    HelpCircle,
    CheckCircle2,
} from 'lucide-react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { Page, PageHeader, PageState, EmptyRow } from '../../components/ui';
import { RefreshButton, usePageRefresh } from '../../components/PageRefresh';
import RowActions from '../../components/RowActions';
import type { MyPerformanceData, PerformanceEvaluation } from '../../services/performanceService';
import { performanceService } from '../../services/performanceService';
import { ArchonAlert } from '../../utils/alerts';
import { useAutoTooltips } from '../../components/Tooltip';
import '../../styles/performance.css';

const RATING_DESCRIPTIONS: Record<number, { title: string; color: string }> = {
    5: { title: 'Outstanding', color: '#10b981' },
    4: { title: 'Exceeds Expectations', color: '#3b82f6' },
    3: { title: 'Meets Expectations', color: '#0d9488' },
    2: { title: 'Needs Improvement', color: '#f97316' },
    1: { title: 'Unsatisfactory', color: '#ef4444' },
};

export default function MyPerformancePage() {
    const [data, setData] = useState<MyPerformanceData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [activeTab, setActiveTab] = useState<'appraisals' | 'self_assess' | 'pips'>('appraisals');
    useAutoTooltips();

    // Self-assessment form state
    const [activeSelfEval, setActiveSelfEval] = useState<PerformanceEvaluation | null>(null);
    const [selfScores, setSelfScores] = useState<Record<number, { rating: number; comments: string }>>({});
    const [achievements, setAchievements] = useState('');
    const [challenges, setChallenges] = useState('');
    const [feedback, setFeedback] = useState('');
    const [submittingSelf, setSubmittingSelf] = useState(false);

    // Detail modal
    const [viewingEval, setViewingEval] = useState<PerformanceEvaluation | null>(null);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await performanceService.getMyPerformance();
            setData(res);
            if (res.pending_self_assessments.length > 0 && !activeSelfEval) {
                const first = res.pending_self_assessments[0];
                setActiveSelfEval(first);
                const initialMap: Record<number, { rating: number; comments: string }> = {};
                (first.scores || []).forEach(sc => {
                    if (sc.criterion_id) {
                        initialMap[sc.criterion_id] = {
                            rating: sc.self_rating || 0,
                            comments: sc.self_comments || '',
                        };
                    }
                });
                setSelfScores(initialMap);
                setAchievements(first.employee_achievements || '');
                setChallenges(first.employee_challenges || '');
                setFeedback(first.employee_feedback || '');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load your performance appraisals.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const refresher = usePageRefresh(loadData);

    const handleRatingSelect = (critId: number, rating: number) => {
        setSelfScores(prev => ({
            ...prev,
            [critId]: {
                ...(prev[critId] || { comments: '' }),
                rating,
            },
        }));
    };

    const handleCommentChange = (critId: number, comments: string) => {
        setSelfScores(prev => ({
            ...prev,
            [critId]: {
                ...(prev[critId] || { rating: 0 }),
                comments,
            },
        }));
    };

    const handleSubmitSelfAssessment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeSelfEval) return;

        const scoresPayload = (activeSelfEval.scores || []).map(sc => {
            const entry = sc.criterion_id ? selfScores[sc.criterion_id] : null;
            return {
                criterion_id: sc.criterion_id,
                self_rating: entry?.rating || 0,
                self_comments: entry?.comments || '',
            };
        });

        const unrated = scoresPayload.filter(s => s.self_rating <= 0);
        if (unrated.length > 0) {
            const confirmed = await ArchonAlert.confirm({
                title: 'Incomplete Self-Rating',
                text: `You have ${unrated.length} criteria without a self-rating score. Would you like to submit your self-assessment anyway?`,
                confirmText: 'Submit Anyway',
            });
            if (!confirmed) return;
        }

        setSubmittingSelf(true);
        try {
            await performanceService.submitSelfAssessment(activeSelfEval.id, {
                scores: scoresPayload,
                achievements: achievements.trim(),
                challenges: challenges.trim(),
                feedback: feedback.trim(),
            });
            await ArchonAlert.success('Your self-assessment has been submitted successfully to your evaluator.');
            await loadData();
        } catch (err: any) {
            await ArchonAlert.error(err.message || 'Failed to submit self-assessment.');
        } finally {
            setSubmittingSelf(false);
        }
    };

    const getRatingClass = (r: string | null) => {
        if (!r) return '';
        switch (r) {
            case 'Outstanding': return 'perf-rating-5';
            case 'Exceeds Expectations': return 'perf-rating-4';
            case 'Meets Expectations': return 'perf-rating-3';
            case 'Needs Improvement': return 'perf-rating-2';
            case 'Unsatisfactory': return 'perf-rating-1';
            default: return '';
        }
    };

    const employee = data?.employee;
    const releasedList = data?.released_evaluations || [];
    const pendingSelfList = data?.pending_self_assessments || [];
    const pipsList = data?.active_pips || [];

    // Calculate self-assessment completion percentage
    const selfProgress = useMemo(() => {
        if (!activeSelfEval || !activeSelfEval.scores || activeSelfEval.scores.length === 0) {
            return { rated: 0, total: 0, pct: 0 };
        }
        const total = activeSelfEval.scores.length;
        let rated = 0;
        activeSelfEval.scores.forEach(sc => {
            if (sc.criterion_id && selfScores[sc.criterion_id]?.rating > 0) {
                rated++;
            }
        });
        const pct = Math.round((rated / total) * 100);
        return { rated, total, pct };
    }, [activeSelfEval, selfScores]);

    // Employee initials
    const employeeInitials = useMemo(() => {
        if (!employee) return 'EP';
        const parts = employee.full_name.trim().split(' ');
        if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        return parts[0].substring(0, 2).toUpperCase();
    }, [employee]);

    return (
        <Page id="my-performance">
            <PageHeader
                title="My Performance & Appraisals"
                subtitle="Review official performance ratings, submit self-assessments, and track development goals"
                actions={data && <RefreshButton id="myPerfRefreshBtn" {...refresher} />}
            />

            <PageState loading={loading && !data} error={error} onRetry={loadData} />

            {employee && (
                <div className="perf-emp-profile-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 320px' }}>
                        <div className="perf-avatar-initials">
                            {employeeInitials}
                        </div>
                        <div>
                            <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                {employee.full_name}
                            </div>
                            <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                Employee ID: <strong>{employee.employee_no}</strong> • Department: <strong>{employee.department}</strong>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                Position: <strong>{employee.position}</strong> • Status: <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>{employee.employment_status || 'Active'}</span>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '1.5rem', borderLeft: '1px solid var(--border)', paddingLeft: '1.25rem', flexWrap: 'wrap' }}>
                        <div>
                            <span style={{ fontSize: '0.71875rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
                                Released Appraisals
                            </span>
                            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)', marginTop: '2px' }}>
                                {releasedList.length}
                            </div>
                        </div>

                        {pendingSelfList.length > 0 && (
                            <div>
                                <span style={{ fontSize: '0.71875rem', color: '#ea580c', textTransform: 'uppercase', fontWeight: 700 }}>
                                    Self-Assessment
                                </span>
                                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ea580c', marginTop: '2px' }}>
                                    {pendingSelfList.length} Pending
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Sub-tab navigation */}
            <div className="att-tabs perf-nav-tabs">
                <button
                    type="button"
                    className={`att-tab perf-nav-tab ${activeTab === 'appraisals' ? 'active' : ''}`}
                    onClick={() => setActiveTab('appraisals')}
                >
                    <Icon as={CheckCircle} /> Official Appraisals ({releasedList.length})
                </button>
                <button
                    type="button"
                    className={`att-tab perf-nav-tab ${activeTab === 'self_assess' ? 'active' : ''}`}
                    onClick={() => setActiveTab('self_assess')}
                >
                    <Icon as={FileText} /> Employee Self-Assessment ({pendingSelfList.length})
                </button>
                <button
                    type="button"
                    className={`att-tab perf-nav-tab ${activeTab === 'pips' ? 'active' : ''}`}
                    onClick={() => setActiveTab('pips')}
                >
                    <Icon as={Target} /> Development Plans & Checkpoints ({pipsList.length})
                </button>
            </div>

            {/* TAB 1: Released Appraisals */}
            {activeTab === 'appraisals' && (
                <div className="card hover-card">
                    <div className="card-header">
                        <div>
                            <h3 className="card-title">Official Performance Appraisal Statements</h3>
                            <p className="card-subtitle">Official records released by management and HR</p>
                        </div>
                    </div>
                    <div className="card-body no-padding">
                        <table className="data-table" id="myPerformanceTable">
                            <thead>
                                <tr>
                                    <th>Reference No.</th>
                                    <th>Evaluation Cycle</th>
                                    <th>Evaluator</th>
                                    <th style={{ textAlign: 'center' }}>Appraisal Date</th>
                                    <th style={{ textAlign: 'center' }}>Final Score</th>
                                    <th style={{ textAlign: 'center' }}>Rating</th>
                                    <th className="actions-col">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {releasedList.length === 0 ? (
                                    <EmptyRow colSpan={7}>
                                        No released appraisals available at this time.
                                    </EmptyRow>
                                ) : (
                                    releasedList.map(ev => (
                                        <tr className="hover-row" key={ev.id}>
                                            <td style={{ fontWeight: 700, color: 'var(--accent)' }}>
                                                {ev.evaluation_no}
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{ev.period_title}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    {ev.evaluation_type}
                                                </div>
                                            </td>
                                            <td style={{ fontSize: '0.8125rem' }}>{ev.evaluator_name}</td>
                                            <td style={{ textAlign: 'center', fontSize: '0.8125rem' }}>
                                                {ev.evaluation_date}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div style={{ fontWeight: 800, color: 'var(--accent)', fontSize: '0.9375rem' }}>
                                                    {ev.overall_score !== null ? Number(ev.overall_score).toFixed(2) : '—'} / 5.00
                                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', fontWeight: 500 }}>
                                                        ({ev.overall_percentage}%)
                                                    </span>
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {ev.overall_rating && (
                                                    <span className={`perf-rating-pill ${getRatingClass(ev.overall_rating)}`}>
                                                        {ev.overall_rating}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="actions-col" style={{ textAlign: 'right' }}>
                                                <RowActions actions={[
                                                    {
                                                        label: 'View Details',
                                                        icon: Eye,
                                                        onClick: async () => {
                                                            const full = await performanceService.getEvaluationDetail(ev.id);
                                                            setViewingEval(full);
                                                        },
                                                    },
                                                    {
                                                        label: 'Official PDF',
                                                        icon: Printer,
                                                        href: performanceService.getEvaluationPdfUrl(ev.id),
                                                        target: '_blank',
                                                    },
                                                ]} />
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: Self-Assessment */}
            {activeTab === 'self_assess' && (
                <div>
                    {pendingSelfList.length === 0 ? (
                        <div className="card" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            <div style={{
                                width: '56px',
                                height: '56px',
                                borderRadius: '12px',
                                background: '#ecfdf5',
                                color: '#10b981',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 1.25rem auto'
                            }}>
                                <Icon as={CheckCircle2} />
                            </div>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)', fontSize: '1.125rem', fontWeight: 800 }}>
                                No Self-Assessments Pending
                            </h4>
                            <p style={{ margin: 0, fontSize: '0.875rem', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                                You are completely up to date! There are no open performance appraisal cycles awaiting your input at this time.
                            </p>
                        </div>
                    ) : (
                        <div className="card">
                            <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <div>
                                    <h3 className="card-title">Employee Self-Assessment Form</h3>
                                    <p className="card-subtitle">
                                        Cycle: <strong>{activeSelfEval?.period_title}</strong> • Deadline: <strong>{activeSelfEval?.target_completion_date || 'Ongoing'}</strong>
                                    </p>
                                </div>

                                {/* Progress Indicator */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                                            Completion Progress
                                        </div>
                                        <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: selfProgress.pct === 100 ? '#10b981' : 'var(--primary)' }}>
                                            {selfProgress.rated} of {selfProgress.total} Criteria ({selfProgress.pct}%)
                                        </div>
                                    </div>
                                    <div style={{ width: '80px', height: '8px', background: 'var(--border)', borderRadius: '9999px', overflow: 'hidden' }}>
                                        <div style={{ width: `${selfProgress.pct}%`, height: '100%', background: selfProgress.pct === 100 ? '#10b981' : 'var(--primary)', transition: 'width 0.3s ease' }}></div>
                                    </div>
                                </div>
                            </div>

                            <form onSubmit={handleSubmitSelfAssessment} className="card-body">
                                <div style={{
                                    padding: '0.875rem 1.125rem',
                                    background: 'rgba(30, 58, 95, 0.04)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '8px',
                                    marginBottom: '1.5rem',
                                    fontSize: '0.8125rem',
                                    color: 'var(--text-secondary)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.625rem'
                                }}>
                                    <Icon as={HelpCircle} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                    <span>
                                        Your self-ratings and reflections are securely submitted to your supervisor. They serve as the foundation for your collaborative performance discussion.
                                    </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <h4 style={{ margin: 0, fontSize: '0.9375rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        Competency Self-Ratings
                                    </h4>
                                    <div className="perf-scale-legend">
                                        {[5, 4, 3, 2, 1].map(lvl => (
                                            <div key={lvl} className="perf-scale-item">
                                                <span className="perf-scale-dot" style={{ background: RATING_DESCRIPTIONS[lvl].color }}></span>
                                                <strong>{lvl}</strong>: {RATING_DESCRIPTIONS[lvl].title}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="perf-criteria-container" style={{ marginBottom: '1.5rem' }}>
                                    {(activeSelfEval?.scores || []).map((sc, i) => {
                                        const critId = sc.criterion_id || 0;
                                        const userEntry = selfScores[critId] || { rating: 0, comments: '' };
                                        const ratingInfo = userEntry.rating > 0 ? RATING_DESCRIPTIONS[userEntry.rating] : null;

                                        return (
                                            <div key={critId || i} className="perf-criterion-card">
                                                <div className="perf-criterion-header">
                                                    <div>
                                                        <div className="perf-criterion-title">
                                                            <span>{sc.criterion_name}</span>
                                                            <span className="perf-criterion-code-tag">CRIT-{i + 1}</span>
                                                        </div>
                                                        {sc.criterion_description && (
                                                            <div className="perf-criterion-desc">
                                                                {sc.criterion_description}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                                        Weight: <strong>{Number(sc.weight).toFixed(1)}%</strong>
                                                    </div>
                                                </div>

                                                <div className="perf-criterion-body-grid">
                                                    <div className="perf-criterion-rating-section">
                                                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                                                            My Rating (1 - 5):
                                                        </label>
                                                        <div className="perf-rating-group">
                                                            {[1, 2, 3, 4, 5].map(star => (
                                                                <button
                                                                    key={star}
                                                                    type="button"
                                                                    className={`perf-rating-btn ${userEntry.rating === star ? `active-${star}` : ''}`}
                                                                    onClick={() => handleRatingSelect(critId, star)}
                                                                    title={`Self Rating ${star} / 5`}
                                                                >
                                                                    {star}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <div className="perf-criterion-rating-caption">
                                                            {ratingInfo ? (
                                                                <span style={{ color: ratingInfo.color }}>
                                                                    <strong>{userEntry.rating}/5:</strong> {ratingInfo.title}
                                                                </span>
                                                            ) : (
                                                                <span style={{ color: 'var(--text-muted)' }}>Select rating</span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>
                                                            Self-Reflection & Accomplishment Examples
                                                        </label>
                                                        <textarea
                                                            className="form-input"
                                                            rows={2}
                                                            style={{ fontSize: '0.8125rem' }}
                                                            placeholder="Detail specific milestones, projects, or accomplishments relevant to this criterion..."
                                                            value={userEntry.comments}
                                                            onChange={e => handleCommentChange(critId, e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div style={{ marginBottom: '1.25rem' }}>
                                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.35rem', color: '#047857' }}>
                                        Key Achievements During This Period
                                    </label>
                                    <textarea
                                        className="form-input"
                                        rows={3}
                                        value={achievements}
                                        onChange={e => setAchievements(e.target.value)}
                                        placeholder="Detail significant milestones delivered, successful initiatives, and quantifiable results..."
                                    />
                                </div>

                                <div style={{ marginBottom: '1.25rem' }}>
                                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.35rem', color: '#c2410c' }}>
                                        Challenges, Bottlenecks, & Support Needed
                                    </label>
                                    <textarea
                                        className="form-input"
                                        rows={3}
                                        value={challenges}
                                        onChange={e => setChallenges(e.target.value)}
                                        placeholder="Mention obstacles faced, resource constraints, or tooling/training that would help you excel..."
                                    />
                                </div>

                                <div style={{ marginBottom: '1.5rem' }}>
                                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                                        Career Aspirations & General Feedback
                                    </label>
                                    <textarea
                                        className="form-input"
                                        rows={2}
                                        value={feedback}
                                        onChange={e => setFeedback(e.target.value)}
                                        placeholder="Share feedback on your role, professional aspirations, or courses you wish to pursue..."
                                    />
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={submittingSelf}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
                                    >
                                        <Icon as={Send} /> {submittingSelf ? 'Submitting...' : 'Submit Self-Assessment'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: PIPs & Development Plans */}
            {activeTab === 'pips' && (
                <div className="card">
                    <div className="card-header">
                        <div>
                            <h3 className="card-title">Performance Improvement & Development Plans</h3>
                            <p className="card-subtitle">Active action milestones, supervisor support, and progress logs</p>
                        </div>
                    </div>
                    <div className="card-body">
                        {pipsList.length === 0 ? (
                            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                <Icon as={Target} style={{ width: '44px', height: '44px', color: '#10b981', margin: '0 auto 1rem auto' }} />
                                <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-primary)' }}>No Active Improvement Plans</h4>
                                <p style={{ margin: 0, fontSize: '0.875rem' }}>
                                    You have no active Performance Improvement Plans assigned. Keep up the strong work!
                                </p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {pipsList.map(pip => (
                                    <div
                                        key={pip.id}
                                        style={{
                                            border: '1px solid var(--border)',
                                            borderRadius: '8px',
                                            padding: '1.25rem',
                                            background: 'var(--bg-card)'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                                                <div style={{
                                                    width: '36px',
                                                    height: '36px',
                                                    borderRadius: '8px',
                                                    background: 'rgba(249, 115, 22, 0.1)',
                                                    color: '#ea580c',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}>
                                                    <Icon as={AlertTriangle} />
                                                </div>
                                                <div>
                                                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                                                        Plan Reference: {pip.pip_no}
                                                    </h4>
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                        Start Date: {pip.start_date} • Target: {pip.target_date}
                                                    </div>
                                                </div>
                                            </div>
                                            <span className={`badge ${pip.status === 'Completed' ? 'badge-success' : pip.status === 'Active' ? 'badge-warning' : 'badge-secondary'}`}>
                                                {pip.status}
                                            </span>
                                        </div>

                                        {/* Stepper Milestones */}
                                        <div className="perf-pip-stepper">
                                            <div className="perf-pip-step completed">
                                                <div className="perf-pip-step-circle">1</div>
                                                <span className="perf-pip-step-label">Initiated</span>
                                            </div>
                                            <div className={`perf-pip-step ${pip.status === 'Active' || pip.status === 'Completed' ? 'completed' : 'active'}`}>
                                                <div className="perf-pip-step-circle">2</div>
                                                <span className="perf-pip-step-label">Action Planning</span>
                                            </div>
                                            <div className={`perf-pip-step ${pip.status === 'Active' ? 'active' : pip.status === 'Completed' ? 'completed' : ''}`}>
                                                <div className="perf-pip-step-circle">3</div>
                                                <span className="perf-pip-step-label">Checkpoints</span>
                                            </div>
                                            <div className={`perf-pip-step ${pip.status === 'Completed' ? 'completed' : ''}`}>
                                                <div className="perf-pip-step-circle">4</div>
                                                <span className="perf-pip-step-label">Final Evaluation</span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', fontSize: '0.8125rem', marginBottom: '0.75rem' }}>
                                            <div>
                                                <strong>Performance Expectations:</strong>
                                                <p style={{ margin: '3px 0 0 0', color: 'var(--text-primary)' }}>{pip.expected_improvements}</p>
                                            </div>
                                            <div>
                                                <strong>Agreed Action Steps:</strong>
                                                <p style={{ margin: '3px 0 0 0', color: 'var(--text-primary)' }}>{pip.action_steps}</p>
                                            </div>
                                            <div>
                                                <strong>Company Support & Resources:</strong>
                                                <p style={{ margin: '3px 0 0 0', color: 'var(--text-primary)' }}>{pip.support_required || 'Regular supervisor mentoring & feedback'}</p>
                                            </div>
                                        </div>

                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '1.5rem',
                                            fontSize: '0.75rem',
                                            color: 'var(--text-secondary)',
                                            borderTop: '1px solid var(--border)',
                                            paddingTop: '0.75rem'
                                        }}>
                                            <span>Schedule: <strong>{pip.follow_up_schedule}</strong></span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* View Full Appraisal Modal */}
            {viewingEval && (
                <Modal
                    open={true}
                    onClose={() => setViewingEval(null)}
                    size="lg"
                    title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: 'var(--radius-md)',
                                background: 'var(--primary)',
                                color: '#fff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <Icon as={Award} />
                            </div>
                            <div>
                                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                    Official Appraisal: {viewingEval.evaluation_no}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    {viewingEval.period_title} • Evaluator: {viewingEval.evaluator_name}
                                </div>
                            </div>
                        </div>
                    }
                    footer={
                        <>
                            <button type="button" className="btn btn-outline" onClick={() => setViewingEval(null)}>
                                Close
                            </button>
                            <a
                                href={performanceService.getEvaluationPdfUrl(viewingEval.id)}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-primary"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                            >
                                <Icon as={Printer} /> Download Official PDF
                            </a>
                        </>
                    }
                >
                    <div style={{ padding: '0.25rem 0' }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: 'var(--bg-secondary)',
                            padding: '1rem 1.25rem',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '1.25rem',
                            border: '1px solid var(--border)'
                        }}>
                            <div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
                                    Cycle & Evaluation Type
                                </span>
                                <div style={{ fontWeight: 800, fontSize: '1rem', marginTop: '2px', color: 'var(--text-primary)' }}>{viewingEval.period_title}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Evaluator: {viewingEval.evaluator_name}</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
                                    Final Score
                                </span>
                                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--accent)', lineHeight: 1, marginTop: '2px' }}>
                                    {viewingEval.overall_score !== null ? Number(viewingEval.overall_score).toFixed(2) : '—'} <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>/ 5.00</span>
                                </div>
                                {viewingEval.overall_rating && (
                                    <div style={{ marginTop: '4px' }}>
                                        <span className={`perf-rating-pill ${getRatingClass(viewingEval.overall_rating)}`}>
                                            {viewingEval.overall_rating}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="table-responsive">
                            <table className="data-table" style={{ width: '100%', marginBottom: '1.25rem' }}>
                                <thead>
                                    <tr>
                                        <th>Criterion</th>
                                        <th style={{ textAlign: 'center' }}>Weight</th>
                                        <th style={{ textAlign: 'center' }}>Rating</th>
                                        <th>Feedback / Remarks</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(viewingEval.scores || []).map((sc, i) => (
                                        <tr key={i}>
                                            <td style={{ fontWeight: 600 }}>{sc.criterion_name}</td>
                                            <td style={{ textAlign: 'center', fontWeight: 600 }}>{Number(sc.weight).toFixed(1)}%</td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="perf-rating-pill perf-rating-4">
                                                    {sc.evaluator_rating || '—'} / 5
                                                </span>
                                            </td>
                                            <td style={{ fontSize: '0.8125rem' }}>{sc.evaluator_comments || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {viewingEval.strengths && (
                            <div style={{ marginBottom: '1rem', padding: '0.875rem', borderRadius: 'var(--radius-md)', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                                <strong style={{ color: '#047857' }}>Manager Remarks on Strengths:</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '0.8125rem', color: 'var(--text-primary)' }}>{viewingEval.strengths}</p>
                            </div>
                        )}
                        {viewingEval.improvements && (
                            <div style={{ marginBottom: '1rem', padding: '0.875rem', borderRadius: 'var(--radius-md)', background: 'rgba(249, 115, 22, 0.05)', border: '1px solid rgba(249, 115, 22, 0.2)' }}>
                                <strong style={{ color: '#c2410c' }}>Areas for Development:</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '0.8125rem', color: 'var(--text-primary)' }}>{viewingEval.improvements}</p>
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </Page>
    );
}
