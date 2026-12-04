import { Tabs } from 'antd';
import type { EntryTranslation } from './useEntryTranslation';

interface Props {
    translation: Pick<EntryTranslation, 'localeOptions' | 'existingLocales' | 'activeLocale' | 'handleTabChange'>;
    editorReady: boolean;
    interactionLocked: boolean;
}

export function EntryTranslationTabs({ translation, editorReady, interactionLocked }: Props) {
    const { localeOptions, existingLocales, activeLocale, handleTabChange } = translation;
    const tabItems = localeOptions.map((loc) => {
        const exists = existingLocales.includes(loc.value);
        return {
            key: loc.value,
            disabled: !editorReady || interactionLocked,
            label: (
                <span className="flex items-center gap-1">
                    {loc.label}
                    {exists ? (
                        <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                    ) : (
                        <span className="w-2 h-2 rounded-full bg-surface-border inline-block" />
                    )}
                </span>
            ),
        };
    });

    return <Tabs activeKey={activeLocale} onChange={handleTabChange} items={tabItems}
        type="card" className="[&>.ant-tabs-nav::before]:border-b-0 [&_.ant-tabs-nav]:mb-0" />;
}
