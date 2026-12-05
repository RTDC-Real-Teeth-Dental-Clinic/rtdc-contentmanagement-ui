import type { SchemaResponseDto } from '../../schemas/types';
import type { ContentEntryResponseDto } from '../types';
import { RelationManager } from '../../../shared/components/RelationManager';

interface Props {
    schema: SchemaResponseDto;
    siteSlug: string;
    entry: ContentEntryResponseDto;
    locale: string;
    language: string;
    disabled: boolean;
}

export function EntryRelations({ schema, siteSlug, entry: currentLocaleEntry, locale: activeLocale, language, disabled: actionsDisabled }: Props) {
    const isPublished = currentLocaleEntry.status === 'published';
    const relationFields = schema.definition.filter(
        (f) => f.type === 'relation' && f.targetSchemaSlug,
    );
    if (relationFields.length === 0) return null;
    return (
        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 mt-6">
            <h3 className="text-base font-semibold text-gray-800 mb-1 pb-3 border-b border-surface-border">
                Relations — {language}
            </h3>
            <p className="text-muted text-xs mt-3 mb-4">
                Select records from the linked Content-Types.
                Populate them on fetch with{' '}
                <code className="bg-gray-100 px-1 rounded text-xs">
                    ?include=&lt;fieldName&gt;
                </code>.
            </p>
            <div className="space-y-6 divide-y divide-surface-border">
                {relationFields.map((f, i) => (
                    <div key={f.name} className={i > 0 ? 'pt-6' : ''}>
                        <RelationManager
                            siteSlug={siteSlug}
                            parentSchemaSlug={schema.slug}
                            key={`${currentLocaleEntry.id}:${f.name}`}
                            parentId={currentLocaleEntry.id}
                            locale={activeLocale}
                            published={isPublished}
                            disabled={actionsDisabled}
                            relationName={f.name}
                            relationType={f.relationType ?? 'one-to-many'}
                            targetSchemaSlug={f.targetSchemaSlug!}
                            labelField={f.labelField ?? undefined}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
