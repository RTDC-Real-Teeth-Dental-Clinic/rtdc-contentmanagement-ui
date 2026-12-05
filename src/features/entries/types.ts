import type { components } from '../../core/api/generated/api';

// ── Content / Entries ─────────────────────────────────────────────────────────
export type ContentStatus = components['schemas']['ContentEntryResponseDto']['status'];

export type ContentEntryResponseDto = components['schemas']['ContentEntryResponseDto'];

export type PagedContentResultDto = components['schemas']['PagedContentResultDto'];

export type CreateContentEntryDto = components['schemas']['CreateContentEntryDto'];

export type UpdateContentEntryDto = components['schemas']['UpdateContentEntryDto'];

export type UpdateStatusDto = Pick<UpdateContentEntryDto, 'status'>;

export type CreateLocalizationDto = components['schemas']['CreateLocalizationDto'];
