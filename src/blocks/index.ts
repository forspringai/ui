// @forspring/ui/blocks: the AppSpring blocks for a React app on shadcn/ui and the kit's theme (epic doz). Add a name here
// with its export; test/blocks.test.ts records the list.

export {
  AppShell,
  type AppShellLang,
  type AppShellOrg,
  type AppShellProduct,
  type AppShellProps,
  barOptionsOf,
} from './app-shell.ts'
export {
  type ApprovalAnswer,
  ApprovalCard,
  type ApprovalCardProps,
  type ApprovalFact,
  type ApprovalStatus,
} from './approval-card.ts'
export {
  ConfirmDestructive,
  type ConfirmDestructiveProps,
  HoldToConfirm,
  type HoldToConfirmProps,
} from './confirm.ts'
export { EmptyState, type EmptyStateAction, type EmptyStateProps } from './empty-state.ts'
export {
  type ActiveFilter,
  FilterBar,
  type FilterBarProps,
  type FilterControl,
  type FilterOption,
} from './filter-bar.ts'
export {
  NavBar,
  type NavBarProps,
  type NavGroup,
  type NavItem,
  NavTabs,
  type NavTabsProps,
  SideNav,
  type SideNavProps,
} from './nav.ts'
export {
  PageHeader,
  type PageHeaderAction,
  type PageHeaderProps,
  type PageHeaderStatus,
} from './page-header.ts'
export { RefusedState, type RefusedStateProps } from './refused-state.ts'
export { type Stat, type StatDelta, StatStrip, type StatStripProps } from './stat-strip.ts'
export {
  type ToastAction,
  type ToastData,
  ToastRegion,
  type ToastRegionProps,
  type ToastTone,
} from './toast-region.ts'
export { Badge, type BadgeProps, type ShadcnBadgeVariant } from './ui/badge.ts'
export {
  Button,
  type ButtonProps,
  buttonVariants,
  type ShadcnButtonSize,
  type ShadcnButtonVariant,
} from './ui/button.ts'
