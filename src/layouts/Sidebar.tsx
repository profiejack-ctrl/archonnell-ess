import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Award, CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, Clock, FolderOpen, Globe,
    IdCard, LogOut, Receipt, Settings, ShieldCheck, User,
    type LucideIcon,
} from 'lucide-react';
import Icon from '../components/Icon';
import ArchonLogo from '../components/ArchonLogo';

interface NavLeaf { path: string; label: string; icon: LucideIcon }
interface NavGroup { key: string; label: string; icon: LucideIcon; children: NavLeaf[]; togglePath?: string }
type NavEntry = ({ kind: 'leaf' } & NavLeaf) | ({ kind: 'group' } & NavGroup);

interface SidebarProps {
    collapsed: boolean;
    onToggleCollapsed: () => void;
    mobileOpen: boolean;
    onNavigate: () => void;
    onLogout: () => void;
}

/** ESS-only Sidebar navigation for the standalone Archon Nell Portal. */
export default function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onNavigate, onLogout }: SidebarProps) {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const main: NavEntry[] = [
        {
            kind: 'group',
            key: 'profile-dropdown',
            label: 'Profile',
            icon: User,
            togglePath: '/employee-self-service',
            children: [
                { path: '/employee-self-service', label: 'Personal & Account Information', icon: IdCard },
                { path: '/my-document', label: 'My Document', icon: FolderOpen },
                { path: '/my-payslip', label: 'My Payslip', icon: Receipt },
                { path: '/my-performance', label: 'My Performance', icon: Award },
            ],
        },
        { kind: 'leaf', path: '/my-attendance', label: 'My Attendance', icon: Clock },
        { kind: 'leaf', path: '/my-leave', label: 'My Leave', icon: CalendarCheck },
        {
            kind: 'group',
            key: 'settings-dropdown',
            label: 'Settings',
            icon: Settings,
            togglePath: '/settings',
            children: [
                { path: '/settings', label: 'Account Security', icon: ShieldCheck },
            ],
        },
    ];

    const groupOf = (path: string) => main.find(e => e.kind === 'group' && e.children.some(c => c.path === path));
    const [expanded, setExpanded] = useState<string | null>(() => {
        const g = groupOf(pathname);
        return g && g.kind === 'group' ? g.key : 'profile-dropdown';
    });
    useEffect(() => {
        const g = groupOf(pathname);
        if (g && g.kind === 'group') setExpanded(g.key);
    }, [pathname]);

    const go = (path: string) => { navigate(path); onNavigate(); };

    const renderLeaf = (item: NavLeaf, sub: boolean) => (
        <a key={item.path} href={`#${item.path}`} className={`nav-item${sub ? ' nav-sub-item' : ''}${pathname === item.path ? ' active' : ''}`}
            onClick={e => { e.preventDefault(); go(item.path); }}>
            <item.icon className="nav-ico" />
            <span>{item.label}</span>
        </a>
    );

    const renderEntry = (entry: NavEntry) => {
        if (entry.kind === 'leaf') return renderLeaf(entry, false);
        const isOpen = expanded === entry.key;
        return (
            <div className={`nav-dropdown${isOpen ? ' expanded' : ''}`} key={entry.key}>
                <a href="#" className="nav-item nav-dropdown-toggle" data-dropdown={entry.key}
                    onClick={e => {
                        e.preventDefault();
                        setExpanded(isOpen ? null : entry.key);
                        if (entry.togglePath) go(entry.togglePath);
                    }}>
                    <entry.icon className="nav-ico" />
                    <span>{entry.label}</span>
                    <ChevronDown className="nav-dropdown-arrow" />
                </a>
                <div className="nav-dropdown-menu" id={entry.key}>
                    {entry.children.map(c => renderLeaf(c, true))}
                </div>
            </div>
        );
    };

    return (
        <aside className={`sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' active' : ''}`} id="sidebar">
            <div className="sidebar-mini-logo" title="Archon Nell Incorporated">
                <ArchonLogo idSuffix="mini" strokeWidth={3} />
            </div>
            <button type="button" className="sidebar-collapse-btn" id="sidebarCollapseBtn" aria-label="Collapse sidebar" onClick={onToggleCollapsed}>
                <Icon as={collapsed ? ChevronRight : ChevronLeft} />
            </button>
            <nav className="sidebar-nav" id="sidebarNav">
                <div className="nav-section">
                    <div className="nav-section-title">Employee Self-Service</div>
                    {main.map(renderEntry)}
                </div>
            </nav>
            <div className="sidebar-footer">
                <a href="/" className="nav-item">
                    <Globe className="nav-ico" />
                    <span>Public Site &amp; Careers</span>
                </a>
                <a href="#" className="nav-item logout-item" onClick={e => { e.preventDefault(); onLogout(); }}>
                    <LogOut className="nav-ico" />
                    <span>Logout</span>
                </a>
            </div>
        </aside>
    );
}
