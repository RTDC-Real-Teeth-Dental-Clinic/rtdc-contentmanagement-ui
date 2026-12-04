import type { ReactNode } from 'react';
import { FolderOutlined } from '@ant-design/icons';
import type { MediaFolderResponseDto } from '../types';

export function MovePickerRow({
    icon,
    label,
    isSelected,
    depth,
    onClick,
}: {
    icon: ReactNode;
    label: string;
    isSelected: boolean;
    depth: number;
    onClick: () => void;
}) {
    return (
        <button type="button" aria-label={label} aria-pressed={isSelected}
            className={`text-left flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors
                ${isSelected ? 'border-primary bg-primary/5' : 'border-surface-border hover:border-primary/40'}`}
            style={{ marginLeft: `${depth * 16}px` }}
            onClick={onClick}
        >
            <span className="text-muted">{icon}</span>
            <span className="text-sm flex-1">{label}</span>
        </button>
    );
}

export function MovePickerFolderTree({
    folders,
    parentId,
    depth,
    selectedId,
    onSelect,
}: {
    folders: MediaFolderResponseDto[];
    parentId: string | null;
    depth: number;
    selectedId: string | undefined;
    onSelect: (id: string) => void;
}) {
    const children = folders
        .filter(f => f.parentFolderId === parentId)
        .sort((a, b) => a.name.localeCompare(b.name));

    return (
        <>
            {children.map(f => (
                <div key={f.id}>
                    <MovePickerRow
                        icon={<FolderOutlined />}
                        label={f.name}
                        isSelected={selectedId === f.id}
                        depth={depth}
                        onClick={() => onSelect(f.id)}
                    />
                    <MovePickerFolderTree
                        folders={folders}
                        parentId={f.id}
                        depth={depth + 1}
                        selectedId={selectedId}
                        onSelect={onSelect}
                    />
                </div>
            ))}
        </>
    );
}
