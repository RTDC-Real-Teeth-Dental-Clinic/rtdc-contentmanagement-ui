import { Alert, Empty, Button } from 'antd';
import type { ReactNode } from 'react';

interface ErrorBlockProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
}

interface EmptyBlockProps {
    description: ReactNode;
    action?: ReactNode;
}

export function ErrorBlock({
    title = 'Something went wrong',
    message = 'Refresh the page or try again in a moment.',
    onRetry,
}: ErrorBlockProps) {
    return (
        <Alert
            type="error"
            showIcon
            className="rounded-xl"
            message={title}
            description={
                <div className="space-y-3">
                    <p className="m-0">{message}</p>
                    {onRetry && (
                        <Button size="small" onClick={onRetry}>
                            Retry
                        </Button>
                    )}
                </div>
            }
        />
    );
}

export function EmptyBlock({ description, action }: EmptyBlockProps) {
    return (
        <div className="bg-white rounded-xl border border-surface-border shadow-sm p-8 md:p-16">
            <Empty description={description} image={Empty.PRESENTED_IMAGE_SIMPLE}>
                {action}
            </Empty>
        </div>
    );
}
