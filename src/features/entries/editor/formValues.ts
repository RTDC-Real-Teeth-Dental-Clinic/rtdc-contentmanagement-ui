import dayjs from 'dayjs';

// Prepare initial form values from server data (handle dayjs for dates)
export function normalizeFormValues(
    data: Record<string, unknown>,
    definition: { name: string; type: string }[]
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...data };
    definition.forEach((f) => {
        if (f.type === 'date' && out[f.name]) {
            out[f.name] = dayjs(out[f.name] as string);
        }
        if (f.type === 'object' && out[f.name] !== undefined && out[f.name] !== null) {
            out[f.name] = typeof out[f.name] === 'string' ? out[f.name] : JSON.stringify(out[f.name], null, 2);
        }
    });
    return out;
}

// Serialize form values back (convert dayjs → ISO, keep booleans, etc.)
export function serializeFormValues(
    values: Record<string, unknown>,
    definition: { name: string; type: string }[]
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...values };
    definition.forEach((f) => {
        if (f.type === 'date' && out[f.name] && dayjs.isDayjs(out[f.name])) {
            out[f.name] = (out[f.name] as dayjs.Dayjs).toISOString();
        }
        if (f.type === 'object' && typeof out[f.name] === 'string') {
            out[f.name] = (out[f.name] as string).trim() === '' ? undefined : JSON.parse(out[f.name] as string);
        }
    });
    delete out['_locale'];
    return out;
}
