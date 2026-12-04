import { QueryBoundary } from '../../../shared/components/QueryBoundary';
import { useMediaPermissions } from './useMediaPermissions';
import { useMediaFolderNavigation } from './useMediaFolderNavigation';
import { useMediaLibraryData } from './useMediaLibraryData';
import { useMediaDialogs } from './useMediaDialogs';
import { useMediaOperations } from './useMediaOperations';
import { useMediaDragDrop } from './useMediaDragDrop';
import { MediaFolderSidebar } from './MediaFolderSidebar';
import { MediaLibraryContent } from './MediaLibraryContent';
import { MediaFolderDialogs } from './MediaFolderDialogs';
import { MoveAssetDialog } from './MoveAssetDialog';

export function MediaLibrary({ websiteId }: { websiteId: string }) {
    const permissions = useMediaPermissions(websiteId);
    const navigation = useMediaFolderNavigation();
    const data = useMediaLibraryData(websiteId, navigation.selectedFolderId);
    const dialogs = useMediaDialogs();
    const operations = useMediaOperations(websiteId, navigation, dialogs);
    const dragDrop = useMediaDragDrop(data.allFolders, data.assets, permissions, operations);

    return <QueryBoundary queries={[data.foldersQuery, data.assetsQuery]} resource="media library">
        <div className="flex min-w-0 flex-col lg:flex-row lg:h-[calc(100dvh-4rem)] lg:overflow-hidden">
            <MediaFolderSidebar data={data} navigation={navigation} dragDrop={dragDrop}
                dialogs={dialogs} operations={operations} permissions={permissions} />
            <MediaLibraryContent data={data} navigation={navigation} dragDrop={dragDrop}
                dialogs={dialogs} operations={operations} permissions={permissions} />
            <MediaFolderDialogs allFolders={data.allFolders} dialogs={dialogs}
                operations={operations} permissions={permissions} />
            <MoveAssetDialog allFolders={data.allFolders} dialogs={dialogs}
                operations={operations} permissions={permissions} />
        </div>
    </QueryBoundary>;
}
