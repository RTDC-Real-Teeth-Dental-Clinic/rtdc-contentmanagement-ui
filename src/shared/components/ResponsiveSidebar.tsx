import { useCallback, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button, Drawer } from 'antd';
import { MenuOutlined } from '@ant-design/icons';

const desktopQuery = '(min-width: 1024px)';
interface Props {
    label: string;
    triggerLabel: string;
    className: string;
    children: ReactNode;
}

/** Keep navigation out of the content width on phones and tablets. */
export function ResponsiveSidebar({ label, triggerLabel, className, children }: Props) {
    const [open, setOpen] = useState(false);
    const id = useId();
    const subscribe = useCallback((notify: () => void) => {
        const query = window.matchMedia(desktopQuery);
        const change = () => { setOpen(false); notify(); };
        query.addEventListener('change', change);
        return () => query.removeEventListener('change', change);
    }, []);
    const desktop = useSyncExternalStore(subscribe,
        () => window.matchMedia(desktopQuery).matches, () => true);
    const closeAfterNavigation = (event: React.MouseEvent) => {
        if ((event.target as HTMLElement).closest('[data-sidebar-close]')) setOpen(false);
    };

    if (desktop) return <aside aria-label={label} className={className}>{children}</aside>;
    return <>
        <div className="shrink-0 border-b border-surface-border bg-white px-4 py-2">
            <Button icon={<MenuOutlined aria-hidden="true" />} className="min-h-11"
                aria-expanded={open} aria-controls={id} onClick={() => setOpen(true)}>{triggerLabel}</Button>
        </div>
        <Drawer id={id} title={label} placement="left" open={open} onClose={() => setOpen(false)}
            size="min(20rem, calc(100vw - 1rem))" styles={{ body: { padding: 0 } }}>
            <aside aria-label={label} onClickCapture={closeAfterNavigation} className="flex min-h-full flex-col bg-white">
                {children}
            </aside>
        </Drawer>
    </>;
}
