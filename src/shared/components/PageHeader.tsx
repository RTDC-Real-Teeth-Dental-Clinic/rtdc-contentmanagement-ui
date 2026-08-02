// Reusable page-level header: title, subtitle, and an optional right-hand action area.
import { Typography } from 'antd';
import type { ReactNode } from 'react';

const { Title, Text } = Typography;

interface PageHeaderProps {
    title: ReactNode;
    subtitle?: ReactNode;
    actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
    return (
        <div className="flex flex-col gap-3 mb-6 md:mb-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
                <Title level={2} className="mb-0! font-bold! text-gray-900! text-2xl! md:text-3xl! break-words">
                    {title}
                </Title>
                {subtitle && (
                    <Text className="text-muted! text-sm">{subtitle}</Text>
                )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
        </div>
    );
}
