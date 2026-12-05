import { apiFieldErrors, readApiError } from '../../../core/api/apiError';
import { useCallback, useEffect, useRef, useState } from 'react';
import { App, type FormInstance } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import axios from 'axios';
import type { usePermissions } from '../../../core/auth/usePermissions';
import { useAppToast } from '../../../shared/hooks/useAppToast';
import { contentApi } from '../api';
import type { ContentStatus } from '../types';
import { cacheSavedEntry, type EntryEditorScope } from '../queries';
import { serializeFormValues } from './formValues';
import type { EntryEditorData } from './useEntryEditorData';
import type { EntryEditorSession } from './useEntryEditorSession';
import type { EntryTranslation } from './useEntryTranslation';

export function useEntryPublishing(scope: EntryEditorScope, data: EntryEditorData,
    translation: EntryTranslation, session: EntryEditorSession, form: FormInstance,
    permissions: Pick<ReturnType<typeof usePermissions>, 'can' | 'reason'>) {
    const { websiteId, schemaId } = scope;
    const { website, schema, entry, isNew, editorReady, hasRequestError } = data;
    const { localeMap, activeLocale, currentLocaleEntry, language, isPublished } = translation;
    const { setDirty, busyRef, isDirty, confirmationOpen, setConfirmationOpen, cancelConfirmation } = session;
    const { can, reason } = permissions;
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useAppToast();
    const { modal } = App.useApp();
    const [isValidating, setIsValidating] = useState(false);
    type SaveRequest = {
        mode: 'create' | 'update' | 'localize';
        action: 'save' | 'unpublish';
        targetId?: string;
        locale: string;
        language: string;
        data: Record<string, unknown>;
        status: ContentStatus;
    };

    const saveMutation = useMutation({
        // Mutation arguments capture the translation at click time, rather than reading mutable tab state.
        mutationFn: (request: SaveRequest) => {
            const operation = request.mode === 'update' ? 'update' : 'create';
            const published = request.status === 'published' || request.mode === 'update' && localeMap[request.locale]?.status === 'published';
            if (!can(operation, { published })) throw new Error(reason(operation, { published }));
            const dto = { data: request.data, status: request.status };
            if (request.mode === 'create')
                return contentApi.create(website!.slug, schema!.slug, { ...dto, locale: request.locale });
            if (request.mode === 'localize')
                return contentApi.createLocalization(website!.slug, schema!.slug, request.targetId!, { ...dto, locale: request.locale });
            return contentApi.update(website!.slug, schema!.slug, request.targetId!, dto);
        },
        onSuccess: (saved, request) => {
            setDirty(false);
            cacheSavedEntry(qc, scope, saved, request.mode === 'create');
            const action = request.action === 'unpublish' ? 'unpublished' : request.status === 'published' ? 'published' : 'saved as a draft';
            toast.success(`${request.language} has been ${action}.`);
            if (request.mode === 'create') {
                navigate({
                    to: '/websites/$websiteId/schemas/$schemaId/entries/$entryId',
                    params: { websiteId, schemaId, entryId: saved.id },
                });
            }
        },
        onError: (error, request) => {
            const validationFailed = readApiError(error)?.code === 'validation_failed' ||
                axios.isAxiosError(error) && error.response?.status === 422;
            if (validationFailed) {
                const errors = apiFieldErrors(error);
                if (errors && typeof errors === 'object' && request.locale === activeLocale) {
                    form.setFields((schema?.definition ?? []).map((field) => ({
                        name: field.name,
                        errors: Object.entries(errors)
                            .filter(([path]) => path === `data.${field.name}` || path.startsWith(`data.${field.name}[`))
                            .flatMap(([, messages]) => Array.isArray(messages) ? messages.filter((message): message is string => typeof message === 'string') : []),
                    })));
                }
            }
            toast.error(validationFailed
                ? `Could not save ${request.language}. Check the fields and try again.`
                : `Could not save ${request.language}. Please try again.`);
        },
        onSettled: () => { busyRef.current = false; },
    });
    const isSaving = saveMutation.isPending && saveMutation.variables?.action === 'save';
    const isUnpublishing = saveMutation.isPending && saveMutation.variables?.action === 'unpublish';
    const interactionLocked = isValidating || confirmationOpen || saveMutation.isPending;
    const writeOperation: 'create' | 'update' = isNew || !currentLocaleEntry ? 'create' : 'update';
    const canEdit = can(writeOperation, { published: !!currentLocaleEntry && isPublished });
    const actionsDisabled = !canEdit || !editorReady || interactionLocked || hasRequestError;

    const saveConfirmed = useCallback((request: SaveRequest) => {
        busyRef.current = true;
        return saveMutation.mutateAsync(request).then(
            () => { setConfirmationOpen(false); },
            (error: unknown) => {
                // Ant Design leaves failed confirmations open for retry; retain their language lock.
                busyRef.current = true;
                throw error;
            },
        );
    }, [saveMutation, busyRef, setConfirmationOpen]);

    const handleSave = useCallback(async (status: ContentStatus = 'draft') => {
        if (actionsDisabled || status === 'published' && !can('publish') || busyRef.current) return;
        busyRef.current = true;
        setIsValidating(true);
        let submitted = false;
        try {
            // Capture identity before async validation; tab changes are locked until it completes.
            const targetId = currentLocaleEntry?.id ?? entry?.id;
            const mode = isNew ? 'create' : currentLocaleEntry ? 'update' : 'localize';
            const raw = await form.validateFields();
            const request: SaveRequest = {
                mode, action: 'save', targetId, locale: activeLocale, language,
                data: serializeFormValues(raw, schema?.definition ?? []), status,
            };
            submitted = true;
            if (status === 'published') {
                setConfirmationOpen(true);
                // Observe completion so rejected saves remain handled while the dialog stays open for retry.
                void modal.confirm({
                    title: `${isPublished ? 'Update' : 'Publish'} ${language}?`,
                    content: `Only the ${language} translation will be ${isPublished ? 'updated on' : 'published to'} the live site. Other translations will stay unchanged.`,
                    okText: isPublished ? 'Update' : 'Publish',
                    cancelText: 'Cancel',
                    onCancel: cancelConfirmation,
                    onOk: () => saveConfirmed(request),
                }).then(() => undefined, () => undefined);
            } else {
                await saveMutation.mutateAsync(request);
            }
        } catch {
            // Field validation is shown inline; request failures have a language-specific toast.
        } finally {
            setIsValidating(false);
            if (!submitted) busyRef.current = false;
        }
    }, [actionsDisabled, can, currentLocaleEntry, entry, isNew, form, activeLocale, language, schema, isPublished, modal, saveMutation, cancelConfirmation, saveConfirmed, busyRef, setConfirmationOpen]);

    const handleUnpublish = () => {
        if (actionsDisabled || !currentLocaleEntry || !isPublished || busyRef.current) return;
        const request: SaveRequest = {
            mode: 'update', action: 'unpublish', targetId: currentLocaleEntry.id,
            locale: activeLocale, language, data: currentLocaleEntry.data, status: 'draft',
        };
        busyRef.current = true;
        setConfirmationOpen(true);
        void modal.confirm({
            title: `Unpublish ${language}?`,
            content: `${language} will no longer be visible on the live site. Other translations will stay unchanged.${isDirty ? ' Unsaved changes in this translation will be discarded.' : ''}`,
            okText: 'Unpublish', okType: 'danger', cancelText: 'Cancel',
            onCancel: cancelConfirmation,
            onOk: () => saveConfirmed(request),
        }).then(() => undefined, () => undefined);
    };

    const handleSaveRef = useRef(handleSave);
    useEffect(() => { handleSaveRef.current = handleSave; }, [handleSave]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                handleSaveRef.current(isPublished ? 'published' : 'draft');
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPublished]);

    return { isSaving, isUnpublishing, interactionLocked, writeOperation, canEdit,
        actionsDisabled, handleSave, handleUnpublish };
}

export type EntryPublishing = ReturnType<typeof useEntryPublishing>;
