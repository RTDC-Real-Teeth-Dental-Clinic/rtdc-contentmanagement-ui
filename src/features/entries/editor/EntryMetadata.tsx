import { Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import type { ContentEntryResponseDto } from '../types';
const { Text } = Typography;

interface Props { isNew: boolean; language: string; entry?: ContentEntryResponseDto }

export function EntryMetadata({ isNew, language, entry: currentLocaleEntry }: Props) {
    return (
        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6">
            <h3 className="text-base font-semibold text-gray-800 mb-4 pb-3 border-b border-surface-border">Publishing Info</h3>

            <div className="space-y-4">
                <div>
                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Language</Text>
                    <Text>{language}</Text>
                </div>
                <div>
                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Current Status</Text>
                    {isNew ? (
                        <Tag className="m-0 rounded-md">NEW</Tag>
                    ) : (
                        <Tag color={currentLocaleEntry?.status === 'published' ? 'success' : 'processing'} className="m-0 rounded-md py-0.5 px-2 font-medium">
                            {currentLocaleEntry?.status.toUpperCase() || 'NOT CREATED'}
                        </Tag>
                    )}
                </div>

                {!isNew && currentLocaleEntry && (
                    <div>
                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Last Updated</Text>
                        <Text className="text-sm font-medium text-gray-700">
                            {dayjs(currentLocaleEntry.updatedAt).format('MMM D, YYYY • h:mm A')}
                        </Text>
                    </div>
                )}

                {!isNew && currentLocaleEntry && (
                    <div>
                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Slug</Text>
                        <Text code className="text-xs break-all">
                            {currentLocaleEntry.slug ?? '—'}
                        </Text>
                    </div>
                )}

                {!isNew && currentLocaleEntry && (
                    <div>
                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Entry ID</Text>
                        <Text className="text-xs font-mono bg-gray-50 p-1.5 rounded border border-gray-100 break-all">
                            {currentLocaleEntry.id}
                        </Text>
                    </div>
                )}
            </div>
        </div>
    );
}
