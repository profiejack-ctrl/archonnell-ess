import { httpGet, backendUrl } from './http';

export interface PayslipListItem {
    id: number;
    payslip_no: string;
    payroll_period_id: number;
    period_no: string;
    period_name: string;
    period_start: string;
    period_end: string;
    pay_date: string;
    pay_frequency: string;
    basic_pay: number;
    gross_pay: number;
    total_deductions: number;
    net_pay: number;
    taxable_compensation: number;
    withholding_tax: number;
    sss_ee: number;
    philhealth_ee: number;
    pagibig_ee: number;
    status: 'Draft' | 'Processing' | 'Finalized' | 'Released';
    released_at: string | null;
    period_notes: string | null;
    payroll_notes: string | null;
}

export interface PayslipLineItem {
    id: number;
    category: string;
    item_name: string;
    rate: number | null;
    quantity: number | null;
    unit: string | null;
    amount: number;
    employer_share: number;
    is_taxable: boolean;
    details: string | null;
}

export interface PayslipDetail {
    company: {
        name: string;
        trade_name: string;
        address: string;
        tin: string;
        contact: string;
    };
    employee: {
        id: number;
        employee_no: string;
        full_name: string;
        department: string;
        position: string;
        employment_status: string;
        contract_type?: string;
        date_hired: string;
        tin: string | null;
        sss_no: string | null;
        philhealth_no: string | null;
        pagibig_no: string | null;
        bank_name: string;
        bank_account_no: string | null;
    };
    payroll: {
        id: number;
        payslip_no: string;
        payroll_period_id: number;
        period_no: string;
        period_name: string;
        period_start: string;
        period_end: string;
        pay_date: string;
        pay_frequency: string;
        status: string;
        released_at: string | null;
        payroll_notes: string | null;
        period_notes: string | null;
        monthly_basic_salary: number;
        daily_rate: number;
        hourly_rate: number;
        days_worked: number;
        days_absent: number;
        minutes_late: number;
        minutes_undertime: number;
        basic_pay: number;
        overtime_pay: number;
        night_diff_pay: number;
        holiday_pay: number;
        rest_day_pay: number;
        allowances_taxable: number;
        allowances_nontaxable: number;
        bonuses_incentives: number;
        adjustments_pay: number;
        other_earnings: number;
        gross_pay: number;
        total_deductions: number;
        net_pay: number;
        government_contributions: {
            sss_ee: number;
            sss_er: number;
            philhealth_ee: number;
            philhealth_er: number;
            pagibig_ee: number;
            pagibig_er: number;
            total_ee: number;
            total_er: number;
        };
        tax: {
            taxable_compensation: number;
            nontaxable_compensation: number;
            bracket_label: string;
            withholding_tax: number;
            ytd_taxable: number;
            ytd_withholding_tax: number;
        };
        ytd: {
            gross: number;
            taxable: number;
            withholding_tax: number;
            net: number;
        };
    };
    earnings: PayslipLineItem[];
    deductions: PayslipLineItem[];
}

export interface MetricComparison {
    period_a: number;
    period_b: number;
    diff: number;
    pct: number;
}

export interface PayslipComparison {
    employee: PayslipDetail['employee'];
    period_a: {
        id: number;
        payslip_no: string;
        period_name: string;
        pay_date: string;
    };
    period_b: {
        id: number;
        payslip_no: string;
        period_name: string;
        pay_date: string;
    };
    comparison: Record<string, MetricComparison>;
}

export const payrollService = {
    /**
     * Lists released payslips for the authenticated employee with optional filtering.
     */
    async getMyPayslips(filters?: { year?: number; month?: number }): Promise<PayslipListItem[]> {
        const params: Record<string, string | number> = {};
        if (filters?.year) params.year = filters.year;
        if (filters?.month) params.month = filters.month;
        const res = await httpGet<{ success: boolean; data: PayslipListItem[] }>('api.php', 'my_payslips', params);
        return res.data;
    },

    /**
     * Retrieves full detail of a released payslip owned by the authenticated employee.
     */
    async getMyPayslipDetail(id: number): Promise<PayslipDetail> {
        const res = await httpGet<{ success: boolean; payslip: PayslipDetail }>('api.php', 'my_payslip_detail', { id });
        return res.payslip;
    },

    /**
     * Compares two released payslips for the authenticated employee.
     */
    async compareMyPayslips(id1: number, id2: number): Promise<PayslipComparison> {
        const res = await httpGet<{ success: boolean; comparison: PayslipComparison }>('api.php', 'my_payslip_compare', {
            id1,
            id2,
        });
        return res.comparison;
    },

    /**
     * URL for downloading or viewing the official PDF generated by dompdf.
     */
    getPdfUrl(id: number, download = false): string {
        return backendUrl(`download-payslip.php?id=${id}${download ? '&download=1' : ''}`);
    },
};

