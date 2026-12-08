import { httpGet, httpPost, backendUrl } from './http';

export interface PerformancePeriod {
    id: number;
    period_no: string;
    title: string;
    period_type: 'Monthly' | 'Quarterly' | 'Semi-Annual' | 'Annual' | 'Special Evaluation' | string;
    start_date: string;
    end_date: string;
    due_date: string;
    status: 'Draft' | 'Active' | 'Closed' | 'Archived' | string;
    description: string | null;
    evaluation_count?: number;
    completed_count?: number;
    total_evaluations?: number;
    completed_evaluations?: number;
}

export interface PerformanceCriterion {
    id: number;
    name: string;
    code: string;
    category: 'Core Competencies' | 'Job-Specific Skills' | 'Leadership & Management' | 'Professional Conduct' | string;
    description: string;
    default_weight: number;
    department_id: number | null;
    department_name?: string | null;
    position_id: number | null;
    position_title?: string | null;
    is_active: boolean;
    sort_order: number;
}

export interface EvaluationScore {
    id?: number;
    criterion_id: number | null;
    criterion_name: string;
    criterion_description?: string;
    weight: number;
    evaluator_rating?: number | null;
    evaluator_comments?: string;
    evaluator_evidence?: string;
    self_rating?: number | null;
    self_comments?: string;
    sort_order?: number;
}

export interface ApprovalHistoryItem {
    id: number;
    action: string;
    from_status: string | null;
    to_status: string | null;
    comments: string | null;
    created_at: string;
    username: string;
    role_name: string;
    user_full_name: string | null;
}

export interface PerformancePip {
    id: number;
    pip_no: string;
    evaluation_id?: number | null;
    employee_id: number;
    created_by?: number;
    performance_issues: string;
    expected_improvements: string;
    action_steps: string;
    support_required?: string;
    start_date: string;
    target_date: string;
    follow_up_schedule: string;
    status: 'Active' | 'In Review' | 'Completed' | 'Extended' | 'Unsuccessful' | string;
    progress_notes?: string;
    final_review_date?: string | null;
    final_comments?: string;
    created_at?: string;
    employee_name?: string;
    employee_no?: string;
    department?: string;
    position?: string;
    creator_name?: string;
}

export interface PerformanceEvaluation {
    id: number;
    evaluation_no: string;
    period_id: number;
    employee_id: number;
    evaluator_id: number;
    reviewer_id: number | null;
    title: string;
    evaluation_type: string;
    status: 'Not Started' | 'Pending Evaluation' | 'In Progress' | 'Submitted' | 'Under Review' | 'Approved' | 'Released' | 'Returned for Revision' | string;
    evaluation_date: string;
    overall_score: number | null;
    overall_percentage: number | null;
    overall_rating: 'Outstanding' | 'Exceeds Expectations' | 'Meets Expectations' | 'Needs Improvement' | 'Unsatisfactory' | string | null;
    self_overall_score: number | null;
    self_overall_rating: string | null;
    general_comments: string | null;
    strengths: string | null;
    improvements: string | null;
    recommended_training: string | null;
    development_goals: string | null;
    improvement_actions: string | null;
    target_completion_date: string | null;
    follow_up_date: string | null;
    employee_feedback: string | null;
    employee_achievements: string | null;
    employee_challenges: string | null;
    employee_submitted_at: string | null;
    submitted_at: string | null;
    reviewed_at: string | null;
    approved_at: string | null;
    released_at: string | null;
    returned_at: string | null;
    return_reason: string | null;
    is_archived?: boolean;
    employee_name?: string;
    employee_no?: string;
    department?: string;
    position?: string;
    employment_status?: string;
    evaluator_name?: string;
    evaluator_full_name?: string;
    reviewer_name?: string | null;
    period_title?: string;
    period_no?: string;
    scores?: EvaluationScore[];
    history?: ApprovalHistoryItem[];
    pip?: PerformancePip | null;
}

export interface PerformanceDashboardData {
    summary: {
        total_employees_evaluated: number;
        pending_evaluations: number;
        completed_evaluations: number;
        outstanding_count: number;
        exceeds_count: number;
        meets_count: number;
        improvement_count: number;
        active_pips: number;
        average_score: number;
        average_pct: number;
    };
    rating_distribution: Array<{
        name: string;
        level: number;
        count: number;
        pct: number;
        color: string;
    }>;
    department_performance: Array<{
        department: string;
        eval_count: number;
        avg_score: number;
        avg_pct: number;
        max_score: number;
        min_score: number;
    }>;
    trends: Array<{
        period_id: number;
        period_no: string;
        period_title: string;
        end_date: string;
        count: number;
        avg_score: number;
        avg_pct: number;
    }>;
}

export interface PerformanceOptions {
    periods: Array<{ id: number; period_no: string; title: string; period_type: string; status: string }>;
    departments: Array<{ id: number; name: string }>;
    positions: Array<{ id: number; title: string; department_id: number; department_name: string }>;
    employees: Array<{
        id: number;
        employee_no: string;
        full_name: string;
        department: string;
        position: string;
        employment_status: string;
        user_id: number | null;
    }>;
    evaluators: Array<{
        id: number;
        username: string;
        role_id: number;
        role_name: string;
        full_name: string | null;
        department: string | null;
        position: string | null;
    }>;
}

export interface PerformanceReportData {
    type: string;
    title: string;
    columns: Array<{ key: string; label: string; align?: string }>;
    rows: any[];
    summary: Record<string, any>;
}

export interface MyPerformanceData {
    employee: {
        employee_id: number;
        employee_no: string;
        full_name: string;
        department: string;
        position: string;
        employment_status: string;
        date_hired: string;
    } | null;
    employee_id: number | null;
    released_evaluations: PerformanceEvaluation[];
    pending_self_assessments: PerformanceEvaluation[];
    active_pips: PerformancePip[];
}

export const performanceService = {
    async getDashboard(filters: Record<string, string | number> = {}): Promise<PerformanceDashboardData> {
        const res = await httpGet<{ success: boolean; dashboard: PerformanceDashboardData }>(
            'api.php',
            'performance_dashboard',
            filters
        );
        return res.dashboard;
    },

    async getOptions(): Promise<PerformanceOptions> {
        const res = await httpGet<{
            success: boolean;
            periods: PerformanceOptions['periods'];
            departments: PerformanceOptions['departments'];
            positions: PerformanceOptions['positions'];
            employees: PerformanceOptions['employees'];
            evaluators: PerformanceOptions['evaluators'];
        }>('api.php', 'performance_options');
        return {
            periods: res.periods || [],
            departments: res.departments || [],
            positions: res.positions || [],
            employees: res.employees || [],
            evaluators: res.evaluators || [],
        };
    },

    async getCriteria(filters: Record<string, string | number> = {}): Promise<PerformanceCriterion[]> {
        const res = await httpGet<{ success: boolean; criteria: PerformanceCriterion[] }>(
            'api.php',
            'performance_criteria_list',
            filters
        );
        return res.criteria || [];
    },

    async saveCriterion(data: Partial<PerformanceCriterion>): Promise<PerformanceCriterion> {
        const res = await httpPost<{ success: boolean; criterion: PerformanceCriterion }>(
            'api.php',
            'performance_criteria_save',
            {
                id: data.id || 0,
                name: data.name || '',
                code: data.code || '',
                category: data.category || 'Core Competencies',
                description: data.description || '',
                default_weight: data.default_weight ?? 10,
                department_id: data.department_id || '',
                position_id: data.position_id || '',
                is_active: data.is_active ? 1 : 0,
                sort_order: data.sort_order ?? 0,
            }
        );
        return res.criterion;
    },

    async deleteCriterion(id: number): Promise<void> {
        await httpPost('api.php', 'performance_criteria_delete', { id });
    },

    async deletePeriod(id: number): Promise<void> {
        await httpPost('api.php', 'performance_period_delete', { id });
    },

    async getPeriods(): Promise<PerformancePeriod[]> {
        const res = await httpGet<{ success: boolean; periods: PerformancePeriod[] }>(
            'api.php',
            'performance_periods_list'
        );
        return res.periods || [];
    },

    async savePeriod(data: Partial<PerformancePeriod>): Promise<PerformancePeriod> {
        const res = await httpPost<{ success: boolean; period: PerformancePeriod }>(
            'api.php',
            'performance_period_save',
            {
                id: data.id || 0,
                period_no: data.period_no || '',
                title: data.title || '',
                period_type: data.period_type || 'Quarterly',
                start_date: data.start_date || '',
                end_date: data.end_date || '',
                due_date: data.due_date || '',
                status: data.status || 'Active',
                description: data.description || '',
            }
        );
        return res.period;
    },

    async getEvaluations(filters: Record<string, string | number> = {}): Promise<PerformanceEvaluation[]> {
        const res = await httpGet<{ success: boolean; evaluations: PerformanceEvaluation[] }>(
            'api.php',
            'performance_evaluations_list',
            filters
        );
        return res.evaluations || [];
    },

    async getEvaluationDetail(id: number): Promise<PerformanceEvaluation> {
        const res = await httpGet<{ success: boolean; evaluation: PerformanceEvaluation }>(
            'api.php',
            'performance_evaluation_detail',
            { id }
        );
        return res.evaluation;
    },

    async saveEvaluation(data: {
        id?: number;
        period_id: number;
        employee_id: number;
        evaluator_id?: number;
        title?: string;
        evaluation_type?: string;
        status?: string;
        evaluation_date?: string;
        general_comments?: string;
        strengths?: string;
        improvements?: string;
        recommended_training?: string;
        development_goals?: string;
        improvement_actions?: string;
        target_completion_date?: string;
        follow_up_date?: string;
        scores: EvaluationScore[];
    }): Promise<PerformanceEvaluation> {
        const res = await httpPost<{ success: boolean; evaluation: PerformanceEvaluation }>(
            'api.php',
            'performance_evaluation_save',
            {
                id: data.id || 0,
                period_id: data.period_id,
                employee_id: data.employee_id,
                evaluator_id: data.evaluator_id || '',
                title: data.title || '',
                evaluation_type: data.evaluation_type || 'Quarterly',
                status: data.status || 'Pending Evaluation',
                evaluation_date: data.evaluation_date || '',
                general_comments: data.general_comments || '',
                strengths: data.strengths || '',
                improvements: data.improvements || '',
                recommended_training: data.recommended_training || '',
                development_goals: data.development_goals || '',
                improvement_actions: data.improvement_actions || '',
                target_completion_date: data.target_completion_date || '',
                follow_up_date: data.follow_up_date || '',
                scores: JSON.stringify(data.scores || []),
            }
        );
        return res.evaluation;
    },

    async deleteEvaluation(id: number): Promise<void> {
        await httpPost('api.php', 'performance_evaluation_delete', { id });
    },

    async transitionEvaluation(
        evaluation_id: number,
        action: 'submit' | 'review' | 'approve' | 'release' | 'return',
        comments?: string
    ): Promise<PerformanceEvaluation> {
        const res = await httpPost<{ success: boolean; evaluation: PerformanceEvaluation }>(
            'api.php',
            'performance_evaluation_transition',
            {
                evaluation_id,
                action,
                comments: comments || '',
            }
        );
        return res.evaluation;
    },

    async savePip(data: Partial<PerformancePip>): Promise<PerformancePip> {
        const res = await httpPost<{ success: boolean; pip: PerformancePip }>(
            'api.php',
            'performance_pip_save',
            {
                id: data.id || 0,
                pip_no: data.pip_no || '',
                evaluation_id: data.evaluation_id || '',
                employee_id: data.employee_id || 0,
                performance_issues: data.performance_issues || '',
                expected_improvements: data.expected_improvements || '',
                action_steps: data.action_steps || '',
                support_required: data.support_required || '',
                start_date: data.start_date || '',
                target_date: data.target_date || '',
                follow_up_schedule: data.follow_up_schedule || 'Weekly',
                status: data.status || 'Active',
                progress_notes: data.progress_notes || '',
                final_comments: data.final_comments || '',
            }
        );
        return res.pip;
    },

    async getMyPerformance(): Promise<MyPerformanceData> {
        const res = await httpGet<{ success: boolean; data: MyPerformanceData }>(
            'api.php',
            'performance_my_data'
        );
        return res.data;
    },

    async submitSelfAssessment(
        evaluation_id: number,
        payload: {
            scores: Array<{ criterion_id: number | null; self_rating: number; self_comments?: string }>;
            achievements?: string;
            challenges?: string;
            feedback?: string;
        }
    ): Promise<PerformanceEvaluation> {
        const res = await httpPost<{ success: boolean; evaluation: PerformanceEvaluation }>(
            'api.php',
            'performance_my_self_assessment',
            {
                evaluation_id,
                scores: JSON.stringify(payload.scores),
                achievements: payload.achievements || '',
                challenges: payload.challenges || '',
                feedback: payload.feedback || '',
            }
        );
        return res.evaluation;
    },

    async getReports(report_type: string, filters: Record<string, string | number> = {}): Promise<PerformanceReportData> {
        const res = await httpGet<{ success: boolean; report: PerformanceReportData }>(
            'api.php',
            'performance_reports',
            { report_type, ...filters }
        );
        return res.report;
    },

    getEvaluationPdfUrl(id: number): string {
        return backendUrl(`export-performance.php?evaluation_id=${id}&format=pdf`);
    },

    getReportExportUrl(report_type: string, format: 'pdf' | 'excel', filters: Record<string, string | number> = {}): string {
        const qs = new URLSearchParams({
            report_type,
            format,
            ...Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, String(v)])),
        });
        return backendUrl(`export-performance.php?${qs.toString()}`);
    },
};

