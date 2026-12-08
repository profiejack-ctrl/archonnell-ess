import { API_BASE, api, backendUrl, httpUpload, type Fields } from './http';

/** Stored statuses of a 201 document. */
export type DocStatus = 'Pending Verification' | 'Verified' | 'Rejected' | 'Correction Required' | 'Expired';
/** Status of a checklist item: a document status, or no current document. */
export type SlotStatus = DocStatus | 'Missing' | 'Not Submitted';
export type Decision = 'verify' | 'reject' | 'correction' | 'expire' | 'pending' | 'missing';

export interface DocumentHistory { action: string; reason: string | null; at: string; by: string | null }

/** A document (one submission / version) in an employee's 201 file. */
export interface Document201 {
    id: number;
    employee_id: number;
    type_id: number | null;
    original_filename: string;
    ext: string;
    file_size: number;
    subtype: string | null;
    source: 'HR' | 'ESS';
    uploaded_at: string;
    uploaded_by_name: string | null;
    status: DocStatus;
    expires_on: string | null;
    reviewed_at: string | null;
    reviewed_by_name: string | null;
    reason: string | null;
    remarks: string | null;
    version_no: number;
    is_current: boolean;
    employment_contract_id: number | null;
    history?: DocumentHistory[];
}

/** A checklist entry (document type) of the 201 file. */
export interface DocType201 {
    id: number;
    category_id: number;
    code: string;
    name: string;
    description: string | null;
    requirement: 'Required' | 'Optional';
    applies_to_contract: string[] | null;
    applies_when: 'Always' | 'Active' | 'Separated';
    employee_visible: boolean;
    employee_can_upload: boolean;
    access_permission: string | null;
    allow_multiple: boolean;
    has_expiry: boolean;
    expiry_reminder_days: number;
    subtype_options: string[] | null;
    is_active: boolean;
    sort_order: number;
    document_count?: number;
}

export interface Category201 {
    id: number;
    code: string;
    name: string;
    description: string | null;
    sort_order: number;
    access_permission: string | null;
    employee_visible: boolean;
    is_active: boolean;
}

export interface ChecklistItem {
    type: DocType201;
    applies: boolean;
    requirement: 'Required' | 'Optional';
    status: SlotStatus;
    documents: Document201[];
    versions: Document201[];
    /** ESS only: the employee may upload now. */
    can_upload?: boolean;
}

export interface Summary201 { required: number; complete: number; missing: number; pending: number; verified: number; rejected: number; correction: number; expired: number }

/** A fully signed employment contract (current or an earlier signed version). */
export interface SignedContract {
    id: number;
    contract_no: string;
    version: number;
    is_current: boolean;
    status: string;
    position: string;
    department: string;
    employment_status: string;
    start_date: string;
    end_date: string | null;
    employee_signed_at: string;
    company_signed_at: string;
    company_signer: string;
    fully_signed_at: string;
    has_final_pdf: boolean;
}

export interface Checklist201 { categories: { id: number; name: string; items: ChecklistItem[] }[]; summary: Summary201 }

export interface MyDocumentsPage extends Checklist201 {
    employee: { employee_no: string; full_name: string; position: string; department: string } | null;
    contracts: SignedContract[];
    max_upload_mb: number;
}

export interface Abilities201 { verify: boolean; upload: boolean; configure: boolean }

export interface File201 extends Checklist201 {
    employee: { id: number; employee_no: string; full_name: string; department: string; position: string; employment_status: string; contract_type: string; date_hired: string | null; email: string | null };
    contracts: SignedContract[];
    can: Abilities201 & { own_file: boolean };
    max_upload_mb: number;
}

export interface Overview201 {
    categories: Category201[];
    types: DocType201[];
    employees: { id: number; employee_no: string; full_name: string; department: string; position: string; employment_status: string; contract_type: string;
        /** type id -> status and whether the type applies to the employee (Required items and items with documents). */
        slots: Record<string, { s: SlotStatus; a: boolean }> }[];
    documents: Document201[];
    can: Abilities201;
    max_upload_mb: number;
    /** The signed-in user's own employee record (its documents are verified by someone else). */
    own_employee_id: number | null;
}

export interface Config201 {
    categories: Category201[];
    types: DocType201[];
    permissions: { name: string; description: string | null }[];
    contract_types: string[];
}

export interface UploadFields { file: File; subtype?: string; expires_on?: string; remarks?: string }

const uploadFields = (f: UploadFields): Record<string, string | Blob> => ({
    file: f.file, subtype: f.subtype ?? '', expires_on: f.expires_on ?? '', remarks: f.remarks ?? '',
});

/** Employee 201 File (Employee Records Management) and ESS > My Documents (own documents only). */
export const documents201Service = {
    overview: () => api.get<Overview201>('page_201'),
    file201: (employeeId: number) => api.get<File201>('employee_201', { employee_id: employeeId }),
    setStatus: (documentId: number, decision: Decision, reason = '', expiresOn = '') =>
        api.post<{ message: string; document: Document201 }>('doc201_set_status', { document_id: documentId, decision, reason, expires_on: expiresOn }),
    hrUpload: (employeeId: number, typeId: number, f: UploadFields, verify: boolean) =>
        httpUpload<{ message: string; document: Document201 }>('api.php', { action: 'doc201_hr_upload', employee_id: String(employeeId), type_id: String(typeId), verify: verify ? '1' : '', ...uploadFields(f) }),
    config: () => api.get<Config201>('doc201_config'),
    saveType: (fields: Fields) =>
        api.post<Config201 & { message: string }>('doc201_save_type', fields),
    saveCategory: (fields: Fields) =>
        api.post<Config201 & { message: string }>('doc201_save_category', fields),
    myDocuments: () => api.get<MyDocumentsPage>('page_my_documents'),
    /** The employee comes from the signed-in account; no employee is sent. */
    submit: (typeId: number, f: UploadFields) =>
        httpUpload<{ message: string; document: Document201 }>('api.php', { action: 'doc201_submit', type_id: String(typeId), confirm: '1', ...uploadFields(f) }),
    /** A stored document (permission / ownership checked by the server). */
    documentUrl: (id: number, download = false) => `${API_BASE}/documents/${id}${download ? '?download=1' : ''}`,
    /** A fully signed contract PDF. */
    contractUrl: (id: number, download = false) => backendUrl(`download-contract.php?id=${id}&kind=final${download ? '&download=1' : ''}`),
};

export const STATUS_BADGE: Record<SlotStatus, string> = {
    'Pending Verification': 'badge-warning', Verified: 'badge-success', Rejected: 'badge-danger', 'Correction Required': 'badge-danger',
    Expired: 'badge-secondary', Missing: 'badge-danger', 'Not Submitted': 'badge-secondary',
};

/** Badge of a history event. */
export const HISTORY_BADGE: Record<string, string> = {
    Submitted: 'badge-info', Resubmitted: 'badge-info', 'Filed by HR': 'badge-info', Verified: 'badge-success', Rejected: 'badge-danger',
    'Correction Requested': 'badge-warning', 'Marked Expired': 'badge-secondary', 'Marked Pending': 'badge-warning', 'Marked Missing': 'badge-danger', 'Expiry Updated': 'badge-info',
};

export const UPLOAD_EXTS = ['pdf', 'jpg', 'jpeg', 'png'];
export const UPLOAD_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];
export const UPLOAD_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

/** Client-side check before uploading (the server checks everything again). '' when fine. */
export function checkUploadFile(f: File, maxMb: number): string {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (!UPLOAD_EXTS.includes(ext) || (f.type && !UPLOAD_MIMES.includes(f.type))) return 'Please choose a PDF, JPG or PNG file.';
    if (f.size > maxMb * 1024 * 1024) return `The file is too large. The maximum size is ${maxMb} MB.`;
    if (f.size === 0) return 'The file is empty.';
    return '';
}

export const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
