import { Activity, BedDouble, BookOpen, ChartLine, Droplets, Dumbbell, FlaskConical, Home, LayoutGrid, Microscope, Moon, Ruler, Settings, Sparkles, Utensils, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  match: (p: string) => boolean;
}

/** Bottom navigation: max five primary destinations. */
export const PRIMARY: NavItem[] = [
  { to: '/', label: 'Início', icon: Home, match: (p) => p === '/' },
  { to: '/treino', label: 'Treino', icon: Dumbbell, match: (p) => p.startsWith('/treino') },
  { to: '/nutricao', label: 'Nutrição', icon: Utensils, match: (p) => p.startsWith('/nutricao') },
  { to: '/recuperacao', label: 'Recuperação', icon: Activity, match: (p) => p.startsWith('/recuperacao') || p.startsWith('/sono') },
  { to: '/mais', label: 'Mais', icon: LayoutGrid, match: (p) => ['/mais', '/suplementos', '/hidratacao', '/corpo', '/relatorios', '/biblioteca', '/config'].some((x) => p.startsWith(x)) },
];

/** Desktop sidebar: all 13 modules. */
export const ALL: NavItem[] = [
  { to: '/', label: 'Visão Geral', icon: Home, match: (p) => p === '/' },
  { to: '/treino', label: 'Treinamento', icon: Dumbbell, match: (p) => p.startsWith('/treino') },
  { to: '/nutricao', label: 'Nutrição', icon: Utensils, match: (p) => p === '/nutricao' || p.startsWith('/nutricao/alimentos') || p.startsWith('/nutricao/plano') },
  { to: '/nutricao/micros', label: 'Micronutrientes', icon: Microscope, match: (p) => p.startsWith('/nutricao/micros') },
  { to: '/nutricao/adaptativa', label: 'Nutrição Adaptativa', icon: Sparkles, match: (p) => p.startsWith('/nutricao/adaptativa') },
  { to: '/suplementos', label: 'Supplement Lab', icon: FlaskConical, match: (p) => p.startsWith('/suplementos') },
  { to: '/recuperacao', label: 'Recovery Lab', icon: Activity, match: (p) => p.startsWith('/recuperacao') },
  { to: '/sono', label: 'Sleep Lab', icon: Moon, match: (p) => p.startsWith('/sono') },
  { to: '/hidratacao', label: 'Hidratação', icon: Droplets, match: (p) => p.startsWith('/hidratacao') },
  { to: '/corpo', label: 'Evolução Corporal', icon: Ruler, match: (p) => p.startsWith('/corpo') },
  { to: '/relatorios', label: 'Relatórios', icon: ChartLine, match: (p) => p.startsWith('/relatorios') },
  { to: '/biblioteca', label: 'Biblioteca Científica', icon: BookOpen, match: (p) => p.startsWith('/biblioteca') },
  { to: '/config', label: 'Configurações', icon: Settings, match: (p) => p.startsWith('/config') },
];

export { BedDouble };
