import { useEffect, useState } from 'react';
import { App, type FormInstance } from 'antd';
import { ExclamationCircleFilled } from '@ant-design/icons';
import { toLocaleOptions, useLocales } from '../../../core/locales';
import type { ContentEntryResponseDto } from '../types';
import type { EntryEditorScope } from '../queries';
import type { EntryEditorData } from './useEntryEditorData';
import type { EntryEditorSession } from './useEntryEditorSession';
import { normalizeFormValues } from './formValues';

export function useEntryTranslation(scope: EntryEditorScope, data: EntryEditorData,
    session: EntryEditorSession, form: FormInstance) {
    const { entryId } = scope;
    const { website, schema, entry, localizations, isNew, editorReady } = data;
    const { isDirtyRef, busyRef, setDirty, setConfirmationOpen, cancelConfirmation } = session;
    const { modal } = App.useApp();
    const [selection, setSelection] = useState<{ entryId: string; locale: string } | null>(null);
    const activeLocale = selection?.entryId === entryId ? selection.locale :
        (isNew ? website?.defaultLocale : entry?.locale) ?? website?.defaultLocale ?? 'en';
    const localeMap: Record<string, ContentEntryResponseDto> = {};
    localizations?.forEach((localized) => { localeMap[localized.locale] = localized; });
    if (entry) localeMap[entry.locale] = entry;
    const currentLocaleEntry = isNew ? undefined : localeMap[activeLocale];
    const existingLocales = Object.keys(localeMap);

    const { data: localeData = [] } = useLocales();
    const localeOptions = toLocaleOptions(website?.supportedLocales ?? ['en'], localeData);
    const localeLabel = localeOptions.find((option) => option.value === activeLocale)?.label ?? activeLocale;
    const language = localeLabel === activeLocale ? activeLocale.toUpperCase() : `${localeLabel} (${activeLocale.toUpperCase()})`;
    const isPublished = currentLocaleEntry?.status === 'published';

    // Reset first: fields absent in one translation must not retain another language's values.
    useEffect(() => {
        if (!editorReady || isDirtyRef.current) return;
        form.resetFields();
        if (currentLocaleEntry) {
            form.setFieldsValue(normalizeFormValues(currentLocaleEntry.data, schema?.definition ?? []));
        } else if (isNew) {
            form.setFieldsValue({ _locale: activeLocale });
        }
    }, [activeLocale, currentLocaleEntry, schema, form, isNew, editorReady, isDirtyRef]);

    const handleTabChange = (nextLocale: string) => {
        if (nextLocale === activeLocale || busyRef.current || !editorReady) return;
        const switchLocale = () => {
            setDirty(false);
            setSelection({ entryId, locale: nextLocale });
        };
        if (isDirtyRef.current) {
            busyRef.current = true;
            setConfirmationOpen(true);
            const nextLabel = localeOptions.find((option) => option.value === nextLocale)?.label ?? nextLocale;
            modal.confirm({
                title: `Unsaved changes in ${language}`,
                content: `Switching from ${language} to ${nextLabel} (${nextLocale.toUpperCase()}) will discard unsaved changes in ${language}.`,
                icon: <ExclamationCircleFilled style={{ color: '#d97706' }} />,
                okText: 'Discard & Switch', okButtonProps: { danger: true }, cancelText: 'Stay on current locale',
                onCancel: () => {
                    cancelConfirmation();
                    if (isNew) form.setFieldValue('_locale', activeLocale);
                },
                onOk: () => { cancelConfirmation(); switchLocale(); },
            });
            return;
        }
        switchLocale();
    };

    return { activeLocale, localeMap, currentLocaleEntry, existingLocales, localeOptions,
        language, isPublished, handleTabChange };
}

export type EntryTranslation = ReturnType<typeof useEntryTranslation>;
