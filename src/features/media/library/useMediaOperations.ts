import { useQueryClient } from '@tanstack/react-query';
import { usePermissionMutation } from '../../../core/auth/usePermissionMutation';
import { useAppToast } from '../../../shared/hooks/useAppToast';
import { useDeleteConfirm } from '../../../shared/hooks/useDeleteConfirm';
import { mediaApi } from '../api';
import { publicMediaAbsoluteUrl } from '../publicUrl';
import type { MediaFolderResponseDto, MediaAssetResponseDto } from '../types';
import { mediaKeys, invalidateMediaFolders } from '../queries';
import type { MediaFolderNavigation } from './useMediaFolderNavigation';
import type { MediaDialogs } from './useMediaDialogs';

export function useMediaOperations(websiteId: string, navigation: MediaFolderNavigation, dialogs: MediaDialogs) {
    const { selectedFolderId, setSelectedFolderId, setExpandedIds } = navigation;
    const { setCreateFolderParentId, setNewFolderName, setRenameFolderTarget, setRenameValue, setMoveAssetTarget } = dialogs;
    const qc = useQueryClient();
    const toast = useAppToast();
    const deleteConfirm = useDeleteConfirm();
    const invalidateFolders = () => {
        invalidateMediaFolders(qc, websiteId);
    };

    // ── Mutations ──────────────────────────────────────────────────────────
    const createFolderMutation = usePermissionMutation('create', {
        mutationFn: (dto: { name: string; parentFolderId: string | null | undefined }) =>
            mediaApi.createFolder(websiteId, { name: dto.name, parentFolderId: dto.parentFolderId }),
        onSuccess: (_, vars) => {
            invalidateFolders();
            if (vars.parentFolderId) {
                setExpandedIds(prev => new Set([...prev, vars.parentFolderId as string]));
            }
            toast.success('Folder created.');
            setCreateFolderParentId(undefined);
            setNewFolderName('');
        },
        onError: (err: { response?: { data?: { error?: string } } }) =>
            toast.error(err?.response?.data?.error ?? 'Failed to create folder.'),
    });

    const renameFolderMutation = usePermissionMutation('update', {
        mutationFn: ({ id, name }: { id: string; name: string }) =>
            mediaApi.renameFolder(websiteId, id, { name }),
        onSuccess: () => {
            invalidateFolders();
            toast.success('Folder renamed.');
            setRenameFolderTarget(null);
            setRenameValue('');
        },
        onError: (err: { response?: { data?: { error?: string } } }) =>
            toast.error(err?.response?.data?.error ?? 'Failed to rename folder.'),
    });

    const deleteFolderMutation = usePermissionMutation('delete', {
        mutationFn: (id: string) => mediaApi.deleteFolder(websiteId, id),
        onSuccess: (_, id) => {
            invalidateFolders();
            qc.invalidateQueries({ queryKey: mediaKeys.assetsRoot(websiteId) });
            if (selectedFolderId === id) setSelectedFolderId(null);
            toast.success('Folder deleted.');
        },
        onError: (err: { response?: { data?: { error?: string } } }) =>
            toast.error(err?.response?.data?.error ?? 'Failed to delete folder.'),
    });

    const moveFolderMutation = usePermissionMutation('update', {
        mutationFn: ({ id, parentFolderId }: { id: string; parentFolderId: string | null }) =>
            mediaApi.moveFolder(websiteId, id, { parentFolderId }),
        onSuccess: (_, vars) => {
            invalidateFolders();
            if (vars.parentFolderId) {
                setExpandedIds(prev => new Set([...prev, vars.parentFolderId as string]));
            }
            toast.success('Folder moved.');
        },
        onError: (err: { response?: { data?: { error?: string } } }) =>
            toast.error(err?.response?.data?.error ?? 'Failed to move folder.'),
    });

    const uploadMutation = usePermissionMutation('create', {
        mutationFn: ({ file }: { file: File }) =>
            mediaApi.upload(websiteId, file, selectedFolderId),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: mediaKeys.assets(websiteId, selectedFolderId) });
            invalidateFolders();
            toast.success('File uploaded.');
        },
        onError: (err: { response?: { data?: { error?: string } } }) =>
            toast.error(err.response?.data?.error ?? 'Upload failed. Please try again.'),
    });

    const deleteAssetMutation = usePermissionMutation('delete', {
        mutationFn: (id: string) => mediaApi.delete(websiteId, id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: mediaKeys.assetsRoot(websiteId) });
            invalidateFolders();
            toast.success('Asset deleted.');
        },
        onError: () => toast.error('Failed to delete asset.'),
    });

    const moveAssetMutation = usePermissionMutation('update', {
        mutationFn: ({ id, folderId }: { id: string; folderId: string | null }) =>
            mediaApi.move(websiteId, id, { folderId }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: mediaKeys.assetsRoot(websiteId) });
            invalidateFolders();
            toast.success('Asset moved.');
            setMoveAssetTarget(null);
        },
        onError: () => toast.error('Failed to move asset.'),
    });

    const deleteFolder = (folder: MediaFolderResponseDto) => deleteConfirm({
        title: 'Delete this folder?', description: 'This permanently removes the folder and all its assets.',
        onConfirm: () => deleteFolderMutation.mutateAsync(folder.id),
    });
    const deleteAsset = (asset: MediaAssetResponseDto) => deleteConfirm({
        title: 'Delete this asset?', onConfirm: () => deleteAssetMutation.mutateAsync(asset.id),
    });
    const copyAssetUrl = async (asset: MediaAssetResponseDto) => {
        try {
            await navigator.clipboard.writeText(publicMediaAbsoluteUrl(asset.id));
            toast.success('URL copied.');
        } catch {
            toast.error('Clipboard access was blocked. Copy the URL manually.');
        }
    };
    return { createFolderMutation, renameFolderMutation, deleteFolderMutation, moveFolderMutation,
        uploadMutation, deleteAssetMutation, moveAssetMutation, deleteFolder, deleteAsset, copyAssetUrl };
}

export type MediaOperations = ReturnType<typeof useMediaOperations>;
