import { usePermissions } from '../../../core/auth/usePermissions';

export function useMediaPermissions(websiteId: string) {
    const { can, reason } = usePermissions({ module: 'media', websiteId });
    return { can, reason };
}

export type MediaPermissions = ReturnType<typeof useMediaPermissions>;
