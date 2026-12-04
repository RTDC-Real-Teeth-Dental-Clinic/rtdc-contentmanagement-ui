import { createFileRoute, useParams } from '@tanstack/react-router';
import { PermissionScope } from '../shared/components/PermissionScope';
import { MediaLibrary } from '../features/media/library/MediaLibrary';

export const Route = createFileRoute('/_auth/websites/$websiteId/media')({
    component: MediaPage,
});

function MediaPage() {
    const { websiteId } = useParams({ from: '/_auth/websites/$websiteId/media' });
    return <PermissionScope module="media" websiteId={websiteId}>
        <MediaLibrary websiteId={websiteId} />
    </PermissionScope>;
}
