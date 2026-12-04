import { createFileRoute, useParams } from '@tanstack/react-router';
import { PermissionScope } from '../shared/components/PermissionScope';
import { EntryEditor } from '../features/entries/editor/EntryEditor';

export const Route = createFileRoute('/_auth/websites/$websiteId/schemas/$schemaId/entries/$entryId')({
    component: EntryEditorPage,
});

function EntryEditorPage() {
    const scope = useParams({ from: '/_auth/websites/$websiteId/schemas/$schemaId/entries/$entryId' });
    return <PermissionScope module="content" websiteId={scope.websiteId} operation={scope.entryId === 'new' ? 'create' : 'read'}>
        <EntryEditor {...scope} />
    </PermissionScope>;
}
