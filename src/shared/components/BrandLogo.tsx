import logoUrl from '../../assets/rtdc-logo.png';

export function BrandLogo({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="339 509 562 378"
            width="562"
            height="378"
            role="img"
            aria-label="RTDC — We specialize in smiles"
            className={`block shrink-0 ${className}`}
        >
            {/* Crop the transparent canvas while preserving the original artwork. */}
            <image
                href={logoUrl}
                width="1240"
                height="1396"
                style={{ filter: 'brightness(0) invert(1)' }}
            />
        </svg>
    );
}
