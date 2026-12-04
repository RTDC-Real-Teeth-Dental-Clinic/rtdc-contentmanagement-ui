import { useCallback, useRef, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';

/** Shared locks keep navigation, translation changes, and publishing from racing. */
export function useEntryEditorSession() {
    const [isDirty, setIsDirty] = useState(false);
    const isDirtyRef = useRef(false);
    const busyRef = useRef(false);
    const [confirmationOpen, setConfirmationOpen] = useState(false);
    const setDirty = useCallback((dirty: boolean) => {
        isDirtyRef.current = dirty;
        setIsDirty(dirty);
    }, []);
    const cancelConfirmation = useCallback(() => {
        busyRef.current = false;
        setConfirmationOpen(false);
    }, []);
    const blocker = useBlocker({
        shouldBlockFn: () => isDirtyRef.current || busyRef.current,
        enableBeforeUnload: () => isDirtyRef.current || busyRef.current,
        withResolver: true,
    });
    return { isDirty, isDirtyRef, setDirty, busyRef, confirmationOpen,
        setConfirmationOpen, cancelConfirmation, blocker };
}

export type EntryEditorSession = ReturnType<typeof useEntryEditorSession>;
