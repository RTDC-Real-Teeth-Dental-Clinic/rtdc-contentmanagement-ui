import { Tooltip } from 'antd';
import { EyeInvisibleOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { PermissionButton } from '../../../shared/components/PermissionButton';
import type { EntryPublishing } from './useEntryPublishing';

interface Props {
    isPublished: boolean;
    publishing: Pick<EntryPublishing, 'writeOperation' | 'handleSave' | 'handleUnpublish' | 'isSaving' | 'isUnpublishing' | 'actionsDisabled'>;
    block?: boolean;
}

export function EntryPublishingControls({ isPublished, publishing, block = false }: Props) {
    const { writeOperation, handleSave, handleUnpublish, isSaving, isUnpublishing, actionsDisabled } = publishing;
    return <>
        {isPublished && <PermissionButton permission="update" published size="large" icon={<EyeInvisibleOutlined aria-hidden="true" />} onClick={handleUnpublish}
            loading={isUnpublishing} disabled={actionsDisabled} danger block={block}>Unpublish</PermissionButton>}
        <Tooltip title="Shortcut: ⌘S or Ctrl+S">
            <PermissionButton permission={writeOperation} published={isPublished} size="large" icon={<SaveOutlined aria-hidden="true" />} onClick={() => handleSave(isPublished ? 'published' : 'draft')}
                loading={isSaving} disabled={actionsDisabled} block={block}>{isPublished ? 'Update' : 'Save Draft'}</PermissionButton>
        </Tooltip>
        {!isPublished && <PermissionButton permission={writeOperation} published type="primary" size="large" icon={<SendOutlined aria-hidden="true" />} onClick={() => handleSave('published')}
            loading={isSaving} disabled={actionsDisabled} block={block}>Publish</PermissionButton>}
    </>;

}
