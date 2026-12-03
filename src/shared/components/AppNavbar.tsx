import { useState } from 'react';
import { usePermissions } from '../../core/auth/usePermissions';
// Top navigation bar — extracted from the authenticated layout shell.
import { Link, useNavigate } from '@tanstack/react-router';
import { Avatar, Dropdown, Typography } from 'antd';
import { LogoutOutlined, UserOutlined, TranslationOutlined, SafetyCertificateOutlined, AuditOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useJwtClaims } from '../../core/auth/AuthContext';
import { useAuth } from '../../core/auth/AuthContext';
import { BrandLogo } from './BrandLogo';

const { Text } = Typography;

export function AppNavbar() {
    const { logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const claims = useJwtClaims();

    const username = claims['sub'] ?? 'Admin';
    const { access, can } = usePermissions();
    const isSuperAdmin = access?.isSuperAdmin === true;

    const handleLogout = () => {
        logout();
        queryClient.clear();
        navigate({ to: '/login' });
    };

    const userMenu = [
        {
            key: 'profile',
            icon: <UserOutlined />,
            label: 'My Profile',
            onClick: () => navigate({ to: '/profile' }),
        },
        { type: 'divider' as const },
        ...(isSuperAdmin ? [{
            key: 'translations',
            icon: <TranslationOutlined />,
            label: 'Manage Locales',
            onClick: () => navigate({ to: '/translations' }),
        }] : []),
        ...(can('read', { module: 'roles' }) || can('read', { module: 'users' }) ? [{
            key: 'roles',
            icon: <SafetyCertificateOutlined />,
            label: 'Roles & Access Control',
            onClick: () => navigate({ to: '/roles' }),
        }] : []),
        ...(isSuperAdmin ? [{
            key: 'audit-logs',
            icon: <AuditOutlined />,
            label: 'Audit Log',
            onClick: () => navigate({ to: '/audit-logs' }),
        }] : []),
        { type: 'divider' as const },
        {
            key: 'logout',
            icon: <LogoutOutlined />,
            label: 'Sign out',
            danger: true,
            onClick: handleLogout,
        },
    ];

    return (
        <header className="bg-primary-dark! flex items-center justify-between px-4 sm:px-4 sm:px-8 h-16 border-b border-white/10">
            <Link to="/websites" aria-label="RTDC websites" className="flex items-center rounded-sm no-underline">
                <BrandLogo className="h-12 w-auto" />
            </Link>

            <Dropdown open={menuOpen} onOpenChange={setMenuOpen} autoFocus menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
                <button type="button" aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Account menu for ${username}`} className="flex items-center gap-2.5 cursor-pointer bg-transparent border-0 p-0 rounded-lg hover:bg-white/10 px-2 py-1.5 transition-colors">
                    <Avatar size={30} icon={<UserOutlined />} className="bg-primary!" />
                    <Text className="text-white/80! text-sm hidden sm:inline font-medium">
                        {username}
                    </Text>
                </button>
            </Dropdown>
        </header>
    );
}
