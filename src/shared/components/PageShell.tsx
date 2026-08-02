import type { ReactNode } from 'react';

interface PageShellProps {
    children: ReactNode;
    maxWidth?: '5xl' | '6xl' | '7xl' | 'none';
    className?: string;
}

const maxWidthClass = {
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    none: '',
};

export function PageShell({ children, maxWidth = '7xl', className = '' }: PageShellProps) {
    return (
        <div className={`p-4 md:p-8 ${maxWidthClass[maxWidth]} ${maxWidth === 'none' ? '' : 'mx-auto'} ${className}`}>
            {children}
        </div>
    );
}
