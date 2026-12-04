import { Modal } from 'antd';
import { ExclamationCircleFilled } from '@ant-design/icons';
import type { EntryEditorSession } from './useEntryEditorSession';

interface Props { session: EntryEditorSession; interactionLocked: boolean; language: string }

export function UnsavedChangesDialog({ session, interactionLocked, language }: Props) {
    const { blocker, setDirty } = session;
    return (
        <Modal
            title={
                <div className="flex items-center gap-2.5 text-amber-600">
                    <ExclamationCircleFilled className="text-xl" />
                    <span className="font-semibold text-gray-900 text-base">Unsaved Changes</span>
                </div>
            }
            open={blocker.status === 'blocked'}
            onOk={() => {
                setDirty(false);
                blocker.proceed?.();
            }}
            onCancel={() => {
                blocker.reset?.();
            }}
            okText="Discard changes & leave"
            okButtonProps={{ danger: true, disabled: interactionLocked, className: 'font-semibold' }}
            cancelText="Stay on page"
            cancelButtonProps={{ className: 'font-semibold' }}
            centered
            destroyOnHidden
        >
            <p className="text-gray-600 text-sm my-3 leading-relaxed">
                You have unsaved changes in {language}. Leaving will discard them. If a save is in progress, wait for it to finish.
            </p>
        </Modal>
    );
}
