import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Clock3,
  FileCode,
  FileSpreadsheet,
  FolderGit2,
  Grid,
  Kanban,
  Landmark,
  Layers,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquare,
  PackageCheck,
  Pencil,
  Settings,
  Shield,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import type { PortalRole, WorkspaceRole } from "@/lib/types";
import { SHOW_ADVANCED_WORKBOARD } from "@/lib/types";

export type NavigationItem = readonly [label: string, href: string, Icon: LucideIcon];

export const iconMap: Record<string, LucideIcon> = {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  Kanban,
  Layers,
  TrendingUp,
  Users,
  Calendar,
  CalendarCheck,
  CalendarDays,
  UserRound,
  Clock3,
  BriefcaseBusiness,
  PackageCheck,
  Megaphone,
  MessageSquare,
  BarChart3,
  FileSpreadsheet,
  CheckSquare,
  ClipboardList,
  FileCode,
  FolderGit2,
  Pencil,
  Shield,
  UserCheck,
  Wrench,
  Settings,
  Grid,
  MapPin,
  Landmark,
};

export function getLucideIcon(iconName?: string): LucideIcon {
  if (!iconName) return LayoutDashboard;
  const trimmed = iconName.trim();
  return iconMap[trimmed] || LayoutDashboard;
}

export type DynamicApiNavItem = {
  id: number;
  title: string;
  route_path: string;
  module_code: string;
  icon: string;
  sidebar_order: number;
};

const adminNav = [
  // Workspace
  ["Command Center", "/work?view=command-center", Sparkles],
  ["Task Board", "/work?view=kanban", Kanban],
  ["Approvals Queue", "/work?view=approvals", CheckSquare],
  ["Timeline & Phases", "/work?view=timeline", Layers],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // Clients & Projects
  ["Clients Master", "/clients", BriefcaseBusiness],
  ["Client Tasks & Calendar", "/clients/tasks", Calendar],
  ["Client Deliverables", "/clients/deliverables", PackageCheck],
  ["Team Work", "/team-work", Users],

  // People & HR
  ["Employees Directory", "/employees", Users],
  ["Attendance", "/attendance", CalendarCheck],
  ["Employee Tracking", "/tracking", MapPin],
  ["Leave Requests", "/leaves", CalendarDays],
  ["Meetings", "/meetings", UserRound],
  ["KPI Performance", "/kpi", TrendingUp],
  ["Salary & Payroll", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
  ["HR Documentation", "/hr-docs", BookOpen],

  // Finance & Accounts
  ["Accounting & Finance", "/accounting", Landmark],

  // Administration
  ["Dynamic Roles", "/roles", Shield],
  ["User Management", "/users", UserCheck],
  ["Page Management", "/pages", FileCode],
  ["Audit Logs", "/audit-logs", BarChart3],
  ["Settings & Access", "/settings", Settings],
] as const satisfies readonly NavigationItem[];

const employeeNav = [
  // Workspace
  ["Task Board", "/work?view=kanban", Kanban],
  ["Approvals Queue", "/work?view=approvals", CheckSquare],
  ["Timeline", "/work?view=timeline", Layers],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // People & HR
  ["Employees Directory", "/employees", Users],
  ["My Attendance", "/attendance", CalendarCheck],
  ["Location Tracking", "/tracking", MapPin],
  ["My Leave", "/leaves", CalendarDays],
  ["Meetings", "/meetings", Users],
  ["My Performance", "/profile", TrendingUp],
  ["My Salary Slips", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
] as const satisfies readonly NavigationItem[];

const hrNav = [
  // Workspace
  ["Task Board", "/work?view=kanban", Kanban],
  ["Approvals Queue", "/work?view=approvals", CheckSquare],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // Clients & Projects
  ["Clients Master", "/clients", BriefcaseBusiness],
  ["Client Tasks & Calendar", "/clients/tasks", Calendar],
  ["Client Deliverables", "/clients/deliverables", PackageCheck],

  // People & HR
  ["Employees Directory", "/employees", Users],
  ["Attendance", "/attendance", CalendarCheck],
  ["Employee Tracking", "/tracking", MapPin],
  ["Leave Requests", "/leaves", CalendarDays],
  ["Meetings", "/meetings", Users],
  ["KPI Performance", "/kpi", TrendingUp],
  ["Salary & Payroll", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
] as const satisfies readonly NavigationItem[];

const accountantNav = [
  // Workspace
  ["Financial Overview", "/dashboard", Landmark],
  ["Task Board", "/work?view=kanban", Kanban],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // Clients & Projects
  ["Clients Master", "/clients", BriefcaseBusiness],
  ["Client Tasks & Calendar", "/clients/tasks", Calendar],
  ["Client Deliverables", "/clients/deliverables", PackageCheck],
  ["Team Work", "/team-work", Users],

  // Finance & Accounts
  ["Accounting & Finance", "/accounting", Landmark],

  // People & HR
  ["Employees Directory", "/employees", Users],
  ["Attendance", "/attendance", CalendarCheck],
  ["Employee Tracking", "/tracking", MapPin],
  ["Leave Requests", "/leaves", CalendarDays],
  ["Meetings", "/meetings", Users],
  ["Salary Slips Hub", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
] as const satisfies readonly NavigationItem[];

const bdoNav = [
  // Workspace
  ["Task Board", "/work?view=kanban", Kanban],
  ["Approvals Queue", "/work?view=approvals", CheckSquare],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // Clients & Projects
  ["Clients Master", "/clients", BriefcaseBusiness],
  ["Client Tasks & Calendar", "/clients/tasks", Calendar],
  ["Client Deliverables", "/clients/deliverables", PackageCheck],

  // People & HR
  ["My Attendance", "/attendance", CalendarCheck],
  ["Location Tracking", "/tracking", MapPin],
  ["My Leave", "/leaves", CalendarDays],
  ["Meetings", "/meetings", Users],
  ["Salary & Payslips", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
] as const satisfies readonly NavigationItem[];

const teamLeadNav = [
  // Workspace
  ["Task Board", "/work?view=kanban", Kanban],
  ["Approvals Queue", "/work?view=approvals", CheckSquare],
  ["Time Tracker", "/timer", Clock3],

  // Tools & Apps
  ["Utility Toolbox", "/tools", Wrench],
  ["Team Chat Hub", "/chat", MessageSquare],

  // Clients & Projects
  ["Client Tasks & Calendar", "/clients/tasks", Calendar],
  ["Client Deliverables", "/clients/deliverables", PackageCheck],
  ["Team Work", "/team-work", Users],

  // People & HR
  ["Employees Directory", "/employees", Users],
  ["Attendance", "/attendance", CalendarCheck],
  ["Employee Tracking", "/tracking", MapPin],
  ["Leave Requests", "/leaves", CalendarDays],
  ["Meetings", "/meetings", Users],
  ["KPI Performance", "/kpi", TrendingUp],
  ["Salary & Payslips", "/salary-slips", FileSpreadsheet],
  ["Reports Center", "/reports", FileSpreadsheet],
  ["Announcements", "/announcements", Megaphone],
] as const satisfies readonly NavigationItem[];

export const workspaceNavigation: Record<WorkspaceRole, readonly NavigationItem[]> = {
  admin: adminNav,
  employee: employeeNav,
  hr: hrNav,
  accountant: accountantNav,
  bdo: bdoNav,
  "team-lead": teamLeadNav,
};

export const getFilteredNavigation = (role: WorkspaceRole): readonly NavigationItem[] => {
  return workspaceNavigation[role] || workspaceNavigation.admin;
};

export type NavCategoryKey = "WORKSPACE" | "TOOLS" | "CLIENTS" | "PEOPLE" | "FINANCE" | "ADMIN";

export interface NavCategory {
  id: NavCategoryKey;
  label: string;
}

export const NAV_CATEGORIES: readonly NavCategory[] = [
  { id: "WORKSPACE", label: "Workspace" },
  { id: "TOOLS", label: "Tools & Apps" },
  { id: "CLIENTS", label: "Clients & Projects" },
  { id: "PEOPLE", label: "People & HR" },
  { id: "FINANCE", label: "Finance & Accounts" },
  { id: "ADMIN", label: "Administration" },
] as const;

export const ITEM_ORDER_WEIGHTS: Record<string, number> = {
  // WORKSPACE
  "command center": 10,
  "task board": 20,
  "approvals queue": 30,
  "timeline & phases": 40,
  "timeline": 40,
  "time tracker": 50,

  // TOOLS & APPS
  "utility toolbox": 10,
  "team chat hub": 20,

  // CLIENTS & PROJECTS
  "clients master": 10,
  "client tasks & calendar": 20,
  "team work": 30,

  // PEOPLE & HR
  "employees directory": 10,
  "attendance": 20,
  "my attendance": 20,
  "employee tracking": 30,
  "location tracking": 30,
  "employee location tracking": 30,
  "leave requests": 40,
  "my leave": 40,
  "meetings": 50,
  "kpi performance": 60,
  "my performance": 60,
  "salary & payroll": 70,
  "salary slips hub": 70,
  "my salary slips": 70,
  "salary & payslips": 70,
  "reports center": 80,
  "announcements": 90,
  "hr documentation": 95,

  // FINANCE & ACCOUNTS
  "financial overview": 5,
  "accounting dashboard": 5,
  "accounting & finance": 10,
  "accounting": 10,

  // ADMINISTRATION
  "dynamic roles": 10,
  "user management": 20,
  "page management": 30,
  "audit logs": 40,
  "settings & access": 50,
  "settings": 50,
};

export function getNavCategory(item: readonly [string, string, any]): NavCategoryKey {
  const [label, href] = item;
  const path = (href || "").toLowerCase();
  const title = (label || "").toLowerCase();

  // 1. Finance & Accounts
  if (
    path.startsWith("/accounting") ||
    path.includes("/accounting") ||
    title.includes("accounting") ||
    title.includes("finance")
  ) {
    return "FINANCE";
  }

  // 2. Administration
  if (
    path.includes("/admin/roles") ||
    path.includes("/admin/users") ||
    path.includes("/admin/audit-logs") ||
    path.includes("/pages") ||
    path.includes("/settings") ||
    title.includes("role") ||
    title.includes("user management") ||
    title.includes("page management") ||
    title.includes("audit log") ||
    title.includes("settings & access") ||
    title === "settings"
  ) {
    return "ADMIN";
  }

  // 3. Tools & Apps
  if (
    path.startsWith("/tools") ||
    path.includes("/tools") ||
    path.startsWith("/chat") ||
    path.includes("/chat") ||
    title.includes("toolbox") ||
    title.includes("utility toolbox") ||
    title.includes("chat")
  ) {
    return "TOOLS";
  }

  // 4. Clients & Projects
  if (
    path.includes("/clients") ||
    path.includes("/team-work") ||
    title.includes("client") ||
    title.includes("team work")
  ) {
    return "CLIENTS";
  }

  // 5. People & HR
  if (
    path.includes("/employees") ||
    path.includes("/attendance") ||
    path.includes("/tracking") ||
    path.includes("/leaves") ||
    path.includes("/meetings") ||
    path.includes("/kpi") ||
    path.includes("/profile") ||
    path.includes("/salary") ||
    path.includes("/reports") ||
    path.includes("/announcements") ||
    path.includes("/hr-docs") ||
    title.includes("employee") ||
    title.includes("attendance") ||
    title.includes("tracking") ||
    title.includes("leave") ||
    title.includes("meeting") ||
    title.includes("kpi") ||
    title.includes("performance") ||
    title.includes("salary") ||
    title.includes("payroll") ||
    title.includes("payslip") ||
    title.includes("report") ||
    title.includes("announcement") ||
    title.includes("hr documentation")
  ) {
    return "PEOPLE";
  }

  // 6. Workspace (Default for tasks, timer, board, approvals, etc.)
  return "WORKSPACE";
}

export interface CategorizedNavGroup {
  category: NavCategory;
  items: (readonly [string, string, any])[];
}

export function groupNavigationByCategory(
  items: readonly (readonly [string, string, any])[]
): CategorizedNavGroup[] {
  const groups: Record<NavCategoryKey, (readonly [string, string, any])[]> = {
    WORKSPACE: [],
    TOOLS: [],
    CLIENTS: [],
    PEOPLE: [],
    FINANCE: [],
    ADMIN: [],
  };

  for (const item of items) {
    const cat = getNavCategory(item);
    groups[cat].push(item);
  }

  // Sort items inside each category by predefined weight
  for (const catKey of Object.keys(groups) as NavCategoryKey[]) {
    groups[catKey].sort((a, b) => {
      const weightA = ITEM_ORDER_WEIGHTS[a[0].toLowerCase().trim()] ?? 100;
      const weightB = ITEM_ORDER_WEIGHTS[b[0].toLowerCase().trim()] ?? 100;
      return weightA - weightB;
    });
  }

  // Return only categories that have at least one item
  return NAV_CATEGORIES
    .map(category => ({
      category,
      items: groups[category.id],
    }))
    .filter(group => group.items.length > 0);
}

export function getWorkspaceRole(portalRole?: string): WorkspaceRole {
  if (!portalRole) return "employee";
  const role = portalRole.trim().toUpperCase();
  if (role === "SUPER_ADMIN" || role === "ADMIN" || role === "OPERATIONS" || role === "OPERATIONS_HEAD") {
    return "admin";
  }
  if (role === "HR") return "hr";
  if (role === "ACCOUNTANT") return "accountant";
  if (role === "BDE" || role === "BDO") return "bdo";
  if (role === "TEAM_LEAD") return "team-lead";
  return "employee";
}

export function getWorkspaceDestination(portalRole?: string): string {
  return "/dashboard";
}

export function isRoleAllowedInWorkspace(portalRole: string | undefined, workspaceRole: WorkspaceRole, user?: any): boolean {
  if (!portalRole) return true;
  const role = portalRole.trim().toUpperCase();
  if (role === "SUPER_ADMIN" || role === "ADMIN") return true;
  if (user?.dynamicRole || user?.dynamic_role || user?.is_superuser || user?.isSuperuser || user?.isSuperadminWildcard) return true;
  return getWorkspaceRole(portalRole) === workspaceRole;
}

export function normalizeWorkspaceRoute(routePath: string, workspaceRole: WorkspaceRole): string {
  if (!routePath || routePath === "/dashboard" || routePath.endsWith("/dashboard")) return "/dashboard";

  const [pathname, search] = routePath.split("?");
  const query = search ? `?${search}` : "";

  if (pathname === "/accounting" || pathname.startsWith("/accounting")) {
    return `${pathname}${query}`;
  }
  if (pathname === "/settings" || pathname === "/admin/settings") {
    return "/settings";
  }
  if (pathname === "/roles" || pathname === "/admin/roles") {
    return "/roles";
  }
  if (pathname === "/users" || pathname === "/admin/users" || pathname === "/super-admin/users") {
    return "/users";
  }
  if (pathname === "/audit-logs" || pathname === "/admin/audit-logs" || pathname === "/admin/audit_logs") {
    return "/audit-logs";
  }
  if (
    pathname === "/salary-slips" ||
    pathname === "/salary" ||
    pathname === "/admin/salary-slips" ||
    pathname.endsWith("/salary-slips") ||
    pathname.endsWith("/salary")
  ) {
    return `/salary-slips`;
  }
  if (pathname === "/announcements" || pathname === "/admin/announcements" || pathname.endsWith("/announcements")) {
    return `/announcements`;
  }
  if (pathname === "/reports" || pathname === "/admin/reports" || pathname.endsWith("/reports")) {
    return `/reports`;
  }
  if (pathname === "/attendance" || pathname === "/admin/attendance" || pathname.endsWith("/attendance")) {
    return `/attendance`;
  }
  if (pathname === "/tracking" || pathname === "/admin/tracking" || pathname.endsWith("/tracking")) {
    return "/tracking";
  }
  if (pathname === "/leaves" || pathname === "/admin/leaves" || pathname.endsWith("/leaves")) {
    return `/leaves`;
  }
  if (pathname === "/meetings" || pathname === "/admin/meetings" || pathname.endsWith("/meetings")) {
    return `/meetings`;
  }
  if (pathname === "/kpi" || pathname === "/admin/kpi" || pathname.endsWith("/kpi")) {
    return `/kpi`;
  }
  if (pathname === "/work" || pathname === "/admin/work" || pathname.endsWith("/work")) {
    return `/work${query}`;
  }
  if (pathname === "/team-work" || pathname === "/admin/team-work" || pathname === "/team-lead/team-work") {
    return "/team-work";
  }
  if (pathname === "/pages" || pathname === "/admin/pages") {
    return "/pages";
  }
  if (pathname === "/timer" || pathname === "/work/timer" || pathname === "/admin/timer") {
    return "/timer";
  }
  if (pathname === "/chat" || pathname === "/admin/chat" || pathname.endsWith("/chat")) {
    return "/chat";
  }
  if (pathname === "/tools" || pathname === "/admin/tools" || pathname.endsWith("/tools")) {
    return "/tools";
  }
  if (pathname === "/clients/deliverables" || pathname === "/hr/deliverables" || pathname === "/admin/clients/deliverables" || pathname.endsWith("/clients/deliverables")) {
    return "/clients/deliverables";
  }
  if (pathname === "/clients/tasks" || pathname === "/admin/clients/tasks" || pathname.endsWith("/clients/tasks")) {
    return "/clients/tasks";
  }
  if (pathname === "/clients" || pathname === "/admin/clients") {
    return "/clients";
  }
  if (pathname === "/employees" || pathname === "/admin/employees") {
    return `/employees${query}`;
  }
  if (pathname === "/hr-docs" || pathname === "/admin/hr-docs" || pathname.endsWith("/hr-docs")) {
    return "/hr-docs";
  }

  // Fallback for custom dynamic roles or raw route paths
  return routePath;
}

export const portalRoleRoutes: Record<PortalRole, WorkspaceRole> = {
  SUPER_ADMIN: "admin",
  ADMIN: "admin",
  HR: "hr",
  ACCOUNTANT: "accountant",
  BDE: "bdo",
  TEAM_LEAD: "team-lead",
  EMPLOYEE: "employee",
  OPERATIONS: "admin",
  OPERATIONS_HEAD: "admin",
};

export const expectedPortalRoles: Record<WorkspaceRole, readonly PortalRole[]> = {
  admin: ["SUPER_ADMIN", "ADMIN", "OPERATIONS", "OPERATIONS_HEAD"],
  hr: ["HR"],
  accountant: ["ACCOUNTANT"],
  bdo: ["BDE"],
  "team-lead": ["TEAM_LEAD"],
  employee: ["EMPLOYEE"],
};

export const expectedPortalRole: Record<WorkspaceRole, PortalRole> = {
  admin: "ADMIN",
  hr: "HR",
  accountant: "ACCOUNTANT",
  bdo: "BDE",
  "team-lead": "TEAM_LEAD",
  employee: "EMPLOYEE",
};

export const workspaceLabels: Record<WorkspaceRole, string> = {
  admin: "Administrator",
  hr: "Human Resources",
  accountant: "Accountant",
  bdo: "Business Development",
  "team-lead": "Team Lead",
  employee: "Employee",
};

export const workspaceFallbackNames: Record<WorkspaceRole, string> = {
  admin: "Administrator",
  hr: "Human Resources",
  accountant: "Accountant",
  employee: "Employee",
  bdo: "Business Development",
  "team-lead": "Team Lead",
};
