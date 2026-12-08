import { Page, PageHeader } from '../../components/ui';
import MyDocumentsCard from './MyDocumentsCard';

/**
 * Profile > My Document: the signed-in employee's own 201 file and employment contract.
 * The server decides whose documents are returned (the employee linked to the account).
 */
export default function MyDocumentPage() {
    return (
        <Page id="my-document">
            <PageHeader title="My Document" subtitle="Your 201 file documents and employment contract" />
            <MyDocumentsCard />
        </Page>
    );
}
