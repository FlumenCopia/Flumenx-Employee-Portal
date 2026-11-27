"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  Layers,
  LayoutGrid,
  List,
  Paperclip,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Upload,
  User,
  X,
  AlertTriangle,
  Flame,
  CheckSquare,
  Sparkles,
  CalendarDays,
} from "lucide-react";
import { PageHeader, PrimaryButton, Badge } from "@/components/ui";
import { Modal } from "@/features/common/Modal";
import { api } from "@/lib/api";
import { toast } from "@/components/ToastContext";
import type { Client, WorkAssignment, WorkPriority, WorkStatus, WorkspaceRole } from "@/lib/types";
import { normalizeDepartment } from "@/lib/types";

type ViewMode = "matrix" | "calendar" | "grouped" | "table";

type Props = {
  role?: WorkspaceRole;
};

const PRIORITY_ORDER: WorkPriority[] = ["Urgent", "High", "Normal", "Low"];

const PRIORITY_COLORS: Record<WorkPriority, { bg: string; border: string; text: string; dot: string }> = {
  Urgent: { bg: "#FEF2F2", border: "#FECACA", text: "#DC2626", dot: "#DC2626" },
  High: { bg: "#FFFBEB", border: "#FDE68A", text: "#D97706", dot: "#D97706" },
  Normal: { bg: "#EFF6FF", border: "#BFDBFE", text: "#2563EB", dot: "#2563EB" },
  Low: { bg: "#F8FAFC", border: "#E2E8F0", text: "#64748B", dot: "#94A3B8" },
};

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "Published": { bg: "#E7F5EE", text: "#16855B", border: "#B2D8CB" },
  "Completed": { bg: "#E7F5EE", text: "#16855B", border: "#B2D8CB" },
  "Approved": { bg: "#E7F5EE", text: "#16855B", border: "#B2D8CB" },
  "In Review": { bg: "#FEF3C7", text: "#D97706", border: "#FCD34D" },
  "In Progress": { bg: "#EFF6FF", text: "#2563EB", border: "#BFDBFE" },
  "Ongoing": { bg: "#EFF6FF", text: "#2563EB", border: "#BFDBFE" },
  "Changes Requested": { bg: "#FEE2E2", text: "#DC2626", border: "#FCA5A5" },
  "Rejected": { bg: "#FEE2E2", text: "#DC2626", border: "#FCA5A5" },
  "Blocked": { bg: "#FEE2E2", text: "#DC2626", border: "#FCA5A5" },
  "Assigned": { bg: "#F1F5F9", text: "#475569", border: "#CBD5E1" },
  "Backlog": { bg: "#F1F5F9", text: "#475569", border: "#CBD5E1" },
};

export function ClientTasksPage({ role }: Props) {
  const [clients, setClients] = useState<Client[]>([]);
  const [tasks, setTasks] = useState<WorkAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("matrix");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");

  const [detailTask, setDetailTask] = useState<WorkAssignment | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [attachmentName, setAttachmentName] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  const [updatingTaskId, setUpdatingTaskId] = useState<string | number | null>(null);

  // New Master Task Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [newTaskForm, setNewTaskForm] = useState({
    client: "",
    title: "",
    description: "",
    assigned_quantity: 1,
    unit: "Reels",
    priority: "Normal" as WorkPriority,
    department_category: "Video Editing",
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  });

  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const [calendarSubView, setCalendarSubView] = useState<"grid" | "agenda">("grid");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [selectedDayTask, setSelectedDayTask] = useState<WorkAssignment | null>(null);
  const [isDayInspectorModalOpen, setIsDayInspectorModalOpen] = useState(false);

  // Dedicated Client & Task Report Center Modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportStartDate, setReportStartDate] = useState<string>(() => {
    const now = new Date();
    const prevMonth = now.getDate() >= 26 ? now.getMonth() : now.getMonth() - 1;
    const year = prevMonth < 0 ? now.getFullYear() - 1 : now.getFullYear();
    const m = prevMonth < 0 ? 12 : prevMonth + 1;
    return `${year}-${String(m).padStart(2, '0')}-26`;
  });
  const [reportEndDate, setReportEndDate] = useState<string>(() => {
    const now = new Date();
    const currMonth = now.getDate() >= 26 ? now.getMonth() + 1 : now.getMonth();
    const year = currMonth > 11 ? now.getFullYear() + 1 : now.getFullYear();
    const m = (currMonth % 12) + 1;
    return `${year}-${String(m).padStart(2, '0')}-25`;
  });
  const [reportClient, setReportClient] = useState<string>("all");
  const [reportDepartment, setReportDepartment] = useState<string>("all");
  const [reportStatus, setReportStatus] = useState<string>("all");
  const [reportPriority, setReportPriority] = useState<string>("all");
  const [reportAssignee, setReportAssignee] = useState<string>("all");
  const [reportDateMode, setReportDateMode] = useState<"dueDate" | "assignDate" | "completionDate" | "any">("any");
  const [reportSearch, setReportSearch] = useState<string>("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [clientsData, tasksData] = await Promise.all([
        api<any>("/clients/").catch(() => []),
        api<any>("/work-assignments/?is_master_client_task=true").catch(() => []),
      ]);

      const clientList = Array.isArray(clientsData) ? clientsData : clientsData?.results || [];
      const taskList = Array.isArray(tasksData) ? tasksData : tasksData?.results || [];

      setClients(clientList);
      setTasks(taskList);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load client tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Must strictly be a client master deliverable task (not a standalone internal employee task)
      if (t.is_master_client_task !== true && (t as any).isMasterClientTask !== true) return false;
      const hasClient = Boolean(t.client || t.client_name || (t as any).client_id);
      if (!hasClient) return false;

      const matchSearch =
        !searchQuery ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.code && t.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        t.client_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.employee_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.unit?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchClient =
        selectedClientId === "all" ||
        String(t.client) === String(selectedClientId) ||
        String((t as any).client_id) === String(selectedClientId);

      const matchPriority = selectedPriority === "all" || t.priority === selectedPriority;
      const matchStatus = selectedStatus === "all" || t.status === selectedStatus;
      const matchDept =
        selectedDepartment === "all" ||
        t.department_category === selectedDepartment ||
        normalizeDepartment(t.department_category) === normalizeDepartment(selectedDepartment);

      return matchSearch && matchClient && matchPriority && matchStatus && matchDept;
    });
  }, [tasks, searchQuery, selectedClientId, selectedPriority, selectedStatus, selectedDepartment]);

  const stats = useMemo(() => {
    const total = filteredTasks.length;
    const urgent = filteredTasks.filter((t) => t.priority === "Urgent").length;
    const high = filteredTasks.filter((t) => t.priority === "High").length;
    const inReview = filteredTasks.filter((t) => t.status === "In Review").length;
    const completed = filteredTasks.filter((t) => t.status === "Completed" || t.status === "Published").length;
    const totalAssignedQty = filteredTasks.reduce((s, t) => s + (t.assigned_quantity || 0), 0);
    const totalCompletedQty = filteredTasks.reduce((s, t) => s + (t.completed_quantity || 0), 0);
    const progress = totalAssignedQty > 0 ? Math.round((totalCompletedQty / totalAssignedQty) * 100) : 0;

    return { total, urgent, high, inReview, completed, totalAssignedQty, totalCompletedQty, progress };
  }, [filteredTasks]);

  const allAssignees = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      const name = (t as any).employee_name || (t as any).assigned_to_name;
      if (name && name !== "Unassigned") set.add(name);
    });
    return Array.from(set).sort();
  }, [tasks]);

  const applyDatePreset = (preset: "salaryCycle" | "today" | "week" | "month" | "all") => {
    const now = new Date();
    if (preset === "today") {
      const todayStr = now.toISOString().slice(0, 10);
      setReportStartDate(todayStr);
      setReportEndDate(todayStr);
    } else if (preset === "week") {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      setReportStartDate(d.toISOString().slice(0, 10));
      setReportEndDate(now.toISOString().slice(0, 10));
    } else if (preset === "month") {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      setReportStartDate(firstDay);
      setReportEndDate(lastDay);
    } else if (preset === "salaryCycle") {
      const prevMonth = now.getDate() >= 26 ? now.getMonth() : now.getMonth() - 1;
      const year = prevMonth < 0 ? now.getFullYear() - 1 : now.getFullYear();
      const m = prevMonth < 0 ? 12 : prevMonth + 1;
      const currMonth = now.getDate() >= 26 ? now.getMonth() + 1 : now.getMonth();
      const endYear = currMonth > 11 ? now.getFullYear() + 1 : now.getFullYear();
      const endM = (currMonth % 12) + 1;
      setReportStartDate(`${year}-${String(m).padStart(2, '0')}-26`);
      setReportEndDate(`${endYear}-${String(endM).padStart(2, '0')}-25`);
    } else if (preset === "all") {
      setReportStartDate("");
      setReportEndDate("");
    }
  };

  const reportFilteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.is_master_client_task !== true && (t as any).isMasterClientTask !== true) return false;
      const hasClient = Boolean(t.client || t.client_name || (t as any).client_id);
      if (!hasClient) return false;

      if (reportClient !== "all") {
        const matchesClient = String(t.client) === reportClient || String((t as any).client_id) === reportClient || String(t.client_name).toLowerCase() === reportClient.toLowerCase();
        if (!matchesClient) return false;
      }

      if (reportDepartment !== "all") {
        const matchDept = t.department_category === reportDepartment || normalizeDepartment(t.department_category) === normalizeDepartment(reportDepartment);
        if (!matchDept) return false;
      }

      if (reportStatus !== "all") {
        if (reportStatus === "Completed" && !["Completed", "Published", "Approved"].includes(t.status)) return false;
        else if (reportStatus !== "Completed" && t.status !== reportStatus) return false;
      }

      if (reportPriority !== "all" && t.priority !== reportPriority) return false;

      if (reportAssignee !== "all") {
        const assigneeName = (t as any).employee_name || (t as any).assigned_to_name || "Unassigned";
        if (assigneeName.toLowerCase() !== reportAssignee.toLowerCase()) return false;
      }

      if (reportSearch) {
        const query = reportSearch.toLowerCase();
        const matches =
          t.title.toLowerCase().includes(query) ||
          (t.code && t.code.toLowerCase().includes(query)) ||
          t.client_name?.toLowerCase().includes(query) ||
          (t as any).employee_name?.toLowerCase().includes(query);
        if (!matches) return false;
      }

      if (reportStartDate || reportEndDate) {
        const dueStr = t.due_date ? t.due_date.slice(0, 10) : "";
        const assignStr = (t as any).assigned_date ? String((t as any).assigned_date).slice(0, 10) : ((t as any).createdAt ? String((t as any).createdAt).slice(0, 10) : "");
        const completedStr = (t as any).completed_at ? String((t as any).completed_at).slice(0, 10) : "";

        const inRange = (dStr: string) => {
          if (!dStr) return false;
          if (reportStartDate && dStr < reportStartDate) return false;
          if (reportEndDate && dStr > reportEndDate) return false;
          return true;
        };

        if (reportDateMode === "dueDate") {
          if (!inRange(dueStr)) return false;
        } else if (reportDateMode === "assignDate") {
          if (!inRange(assignStr)) return false;
        } else if (reportDateMode === "completionDate") {
          if (!inRange(completedStr)) return false;
        } else {
          const anyMatch = inRange(dueStr) || inRange(assignStr) || inRange(completedStr);
          if (!anyMatch) return false;
        }
      }

      return true;
    });
  }, [tasks, reportClient, reportDepartment, reportStatus, reportPriority, reportAssignee, reportSearch, reportStartDate, reportEndDate, reportDateMode]);

  const reportStats = useMemo(() => {
    const total = reportFilteredTasks.length;
    const completed = reportFilteredTasks.filter((t) => ["Completed", "Published", "Approved"].includes(t.status)).length;
    const inReview = reportFilteredTasks.filter((t) => t.status === "In Review").length;
    const pending = total - completed;
    const totalDeliveredUnits = reportFilteredTasks.reduce((s, t) => s + (t.completed_quantity || 0), 0);
    const totalTargetUnits = reportFilteredTasks.reduce((s, t) => s + (t.assigned_quantity || 1), 0);
    const totalEstHours = reportFilteredTasks.reduce((s, t) => s + (t.estimated_hours || 0), 0);
    const totalActualHours = reportFilteredTasks.reduce((s, t) => {
      const act = (t as any).actual_hours || 0;
      const secs = (t as any).total_time_spent_seconds || (t as any).total_time_spent || 0;
      return s + Math.max(act, Math.round((secs / 3600) * 10) / 10);
    }, 0);
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      inReview,
      pending,
      totalDeliveredUnits,
      totalTargetUnits,
      totalEstHours: Math.round(totalEstHours * 10) / 10,
      totalActualHours: Math.round(totalActualHours * 10) / 10,
      completionPct,
    };
  }, [reportFilteredTasks]);

  const handleDownloadReportCSV = () => {
    if (reportFilteredTasks.length === 0) {
      toast.error("No tasks match the selected report criteria.");
      return;
    }

    const periodStr = reportStartDate && reportEndDate ? `${reportStartDate} to ${reportEndDate}` : "All Time";
    const headers = [
      "Client Name",
      "Task Code",
      "Master Deliverable Title",
      "Department",
      "Assigned Person",
      "Task Assign Date",
      "To Be Done By Date (Due Date)",
      "Task Done By",
      "Completion Date",
      "Status",
      "Priority",
      "Delivered Units",
      "Target Units",
      "Unit Type",
      "Est Hours",
      "Actual Hours Spent",
      "Time Spent Formatted",
    ];

    const rows = reportFilteredTasks.map((t) => {
      const isDone = ["Completed", "Published", "Approved"].includes(t.status);
      const assignDateStr = (t as any).assigned_date ? String((t as any).assigned_date).slice(0, 10) : ((t as any).createdAt ? String((t as any).createdAt).slice(0, 10) : "N/A");
      const dueDateStr = t.due_date ? t.due_date.slice(0, 10) : "N/A";
      const completedDateStr = (t as any).completed_at ? String((t as any).completed_at).slice(0, 10) : (isDone ? "Completed" : "In Progress");
      const assignedPerson = (t as any).employee_name || (t as any).assigned_to_name || "Unassigned";
      const doneByPerson = isDone ? assignedPerson : "Pending";
      const totalSecs = (t as any).total_time_spent_seconds || (t as any).total_time_spent || 0;
      const actHours = Math.max((t as any).actual_hours || 0, Math.round((totalSecs / 3600) * 10) / 10);
      const timeFmt = `${Math.floor(totalSecs / 3600)}h ${Math.floor((totalSecs % 3600) / 60)}m`;

      return [
        `"${(t.client_name || "General").replace(/"/g, '""')}"`,
        t.code || "N/A",
        `"${(t.title || "").replace(/"/g, '""')}"`,
        t.department_category || "General",
        `"${assignedPerson.replace(/"/g, '""')}"`,
        assignDateStr,
        dueDateStr,
        `"${doneByPerson.replace(/"/g, '""')}"`,
        completedDateStr,
        t.status || "Assigned",
        t.priority || "Normal",
        t.completed_quantity || 0,
        t.assigned_quantity || 1,
        t.unit || "Units",
        t.estimated_hours || 0,
        actHours,
        timeFmt,
      ];
    });

    const meta = [
      `# FLUMENX CLIENT TASKS & DELIVERABLES REPORT`,
      `# Time Period: ${periodStr}`,
      `# Generated On: ${new Date().toLocaleString()}`,
      `# Total Tasks: ${reportStats.total} | Completed: ${reportStats.completed} (${reportStats.completionPct}%) | Total Hours: ${reportStats.totalActualHours}h`,
      "",
    ];

    const csv = meta.join("\n") + headers.join(",") + "\n" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `FLUMENX_REPORT_${reportStartDate || "START"}_TO_${reportEndDate || "END"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${reportFilteredTasks.length} tasks for period ${periodStr}`);
  };

  const handleCreateMasterTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.client || !newTaskForm.title.trim()) {
      toast.error("Please select a client and enter a deliverable title.");
      return;
    }

    setCreatingTask(true);
    try {
      const payload = {
        client: newTaskForm.client,
        title: newTaskForm.title.trim(),
        description: newTaskForm.description.trim(),
        assigned_quantity: Number(newTaskForm.assigned_quantity) || 1,
        unit: newTaskForm.unit,
        priority: newTaskForm.priority,
        department_category: newTaskForm.department_category,
        due_date: newTaskForm.due_date,
        is_master_client_task: true,
        status: "Assigned",
      };

      const created = await api<WorkAssignment>("/work-assignments/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast.success("Master client deliverable created successfully!");
      setCreateModalOpen(false);
      setNewTaskForm({
        client: clients.length > 0 ? String(clients[0].id) : "",
        title: "",
        description: "",
        assigned_quantity: 1,
        unit: "Reels",
        priority: "Normal",
        department_category: "Video Editing",
        due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      });
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create master client task");
    } finally {
      setCreatingTask(false);
    }
  };

  const handleQuickStatusChange = async (taskId: string | number, newStatus: WorkStatus) => {
    setUpdatingTaskId(taskId);
    try {
      const updated = await api<WorkAssignment>(`/work-assignments/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated, status: newStatus } : t)));
      if (detailTask && detailTask.id === taskId) {
        setDetailTask((prev) => (prev ? { ...prev, ...updated, status: newStatus } : null));
      }
      toast.success(`Status updated to ${newStatus}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleQuickPriorityChange = async (taskId: string | number, newPriority: WorkPriority) => {
    try {
      const updated = await api<WorkAssignment>(`/work-assignments/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({ priority: newPriority }),
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated, priority: newPriority } : t)));
      if (detailTask && detailTask.id === taskId) {
        setDetailTask((prev) => (prev ? { ...prev, ...updated, priority: newPriority } : null));
      }
      toast.success(`Priority updated to ${newPriority}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update priority");
    }
  };

  const handleIncrement = async (taskId: string | number, delta: number = 1) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextQty = Math.max(0, Math.min(task.assigned_quantity || 100, (task.completed_quantity || 0) + delta));
    const targetStatus = nextQty >= (task.assigned_quantity || 100) ? "In Review" : task.status === "Assigned" ? "In Progress" : task.status;

    try {
      const updated = await api<WorkAssignment>(`/work-assignments/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({ completed_quantity: nextQty, status: targetStatus }),
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated, completed_quantity: nextQty, status: targetStatus } : t)));
      toast.success(`Progress updated: ${nextQty}/${task.assigned_quantity} ${task.unit}`);
    } catch (err: any) {
      toast.error(err?.message || "Could not update item progress");
    }
  };

  const handleUploadAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !selectedFile) return;
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (attachmentName.trim()) {
        formData.append("name", attachmentName.trim());
      }

      const res = await api<any>(`/work-assignments/${detailTask.id}/attachments/`, {
        method: "POST",
        body: formData,
      });

      setTasks((prev) => prev.map((t) => (t.id === detailTask.id ? { ...t, attachments: res.attachments || [...(t.attachments || []), { name: selectedFile.name, url: res.url || "#" }] } : t)));
      setDetailTask((prev) => prev ? { ...prev, attachments: res.attachments || [...(prev.attachments || []), { name: selectedFile.name, url: res.url || "#" }] } : null);

      toast.success("Asset document uploaded successfully!");
      setUploadModalOpen(false);
      setSelectedFile(null);
      setAttachmentName("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload file");
    } finally {
      setUploadingFile(false);
    }
  };

  const calendarDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: { date: Date; isCurrentMonth: boolean; dateStr: string }[] = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      days.push({ date: d, isCurrentMonth: false, dateStr: d.toISOString().slice(0, 10) });
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push({ date: d, isCurrentMonth: true, dateStr: d.toISOString().slice(0, 10) });
    }

    const remaining = 35 - days.length > 0 ? 35 - days.length : 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push({ date: d, isCurrentMonth: false, dateStr: d.toISOString().slice(0, 10) });
    }

    return days;
  }, [calendarDate]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, WorkAssignment[]> = {};
    for (const t of filteredTasks) {
      if (t.due_date) {
        const dateStr = t.due_date.slice(0, 10);
        if (!map[dateStr]) map[dateStr] = [];
        map[dateStr].push(t);
      }
    }
    return map;
  }, [filteredTasks]);

  const tasksByClient = useMemo(() => {
    const map: Record<string, { client?: Client; tasks: WorkAssignment[] }> = {};
    for (const c of clients) {
      map[String(c.id)] = { client: c, tasks: [] };
    }
    for (const t of filteredTasks) {
      const cId = String(t.client || (t as any).client_id || "unassigned");
      if (!map[cId]) map[cId] = { tasks: [] };
      map[cId].tasks.push(t);
    }
    return map;
  }, [filteredTasks, clients]);

  const exportTasksCSV = () => {
    if (filteredTasks.length === 0) {
      toast.error("No tasks match the current filter to export.");
      return;
    }
    const headers = [
      "Client",
      "Task Code",
      "Master Deliverable / Task Title",
      "Department",
      "Assigned To",
      "Priority",
      "Status",
      "Completed Units",
      "Total Units",
      "Unit Type",
      "Due Date",
      "Actual Hours Spent",
    ];

    const rows = filteredTasks.map((t) => [
      t.client_name || "General",
      t.code || "N/A",
      `"${(t.title || "").replace(/"/g, '""')}"`,
      t.department_category || "General",
      (t as any).assigned_to_name || (t as any).assignee_name || (t as any).assigned_to?.name || "Unassigned",
      t.priority || "Normal",
      t.status || "Assigned",
      t.completed_quantity || 0,
      t.assigned_quantity || 1,
      t.unit || "Units",
      t.due_date ? t.due_date.slice(0, 10) : "N/A",
      (t as any).actual_hours || ((t as any).total_time_spent ? Math.round(((t as any).total_time_spent / 3600) * 10) / 10 : 0),
    ]);

    let csv = headers.join(",") + "\n" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `FLUMENX_CLIENT_TASKS_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${filteredTasks.length} tasks successfully.`);
  };

  const exportClientSummaryCSV = () => {
    if (clients.length === 0) {
      toast.error("No client data available to export.");
      return;
    }
    const headers = [
      "Client Name",
      "Client Code",
      "Total Master Tasks",
      "Completed Tasks",
      "Pending / In Progress",
      "Total Delivered Units",
      "Total Target Units",
      "Progress %",
    ];

    const summaryMap = new Map<string, { total: number; completed: number; pending: number; unitsDelivered: number; unitsTarget: number }>();

    filteredTasks.forEach((t) => {
      const cName = t.client_name || "General";
      const existing = summaryMap.get(cName) || { total: 0, completed: 0, pending: 0, unitsDelivered: 0, unitsTarget: 0 };
      existing.total += 1;
      const isDone = t.status === "Completed" || t.status === "Published" || t.status === "Approved";
      if (isDone) existing.completed += 1;
      else existing.pending += 1;
      existing.unitsDelivered += Number(t.completed_quantity || 0);
      existing.unitsTarget += Number(t.assigned_quantity || 1);
      summaryMap.set(cName, existing);
    });

    const rows: string[][] = [];
    summaryMap.forEach((data, clientName) => {
      const clientObj = clients.find((c) => c.name === clientName) as any;
      const progress = data.unitsTarget > 0 ? Math.round((data.unitsDelivered / data.unitsTarget) * 100) : 0;
      rows.push([
        `"${clientName.replace(/"/g, '""')}"`,
        clientObj?.client_code || clientObj?.code || "N/A",
        String(data.total),
        String(data.completed),
        String(data.pending),
        String(data.unitsDelivered),
        String(data.unitsTarget),
        `${progress}%`,
      ]);
    });

    let csv = headers.join(",") + "\n" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `FLUMENX_CLIENT_SUMMARY_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported summary for ${rows.length} clients.`);
  };

  return (
    <>
      <div style={{ padding: "0 4px" }}>
        <PageHeader
          title="Client Tasks & Calendar Command Center"
          subtitle="Unified matrix of client master deliverable pipelines, priority queues, task attachments, and deliverable deadlines."
          action={
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <button
                onClick={() => setReportModalOpen(true)}
                title="Generate comprehensive date-based task & deliverable audit report"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "9px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "linear-gradient(135deg, #087A5B, #065F46)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(8,122,91,0.35)",
                }}
              >
                <FileSpreadsheet size={16} /> 📊 Date-Based Task Reports
              </button>

              <button
                onClick={exportTasksCSV}
                title="Download detailed client tasks & deliverables report as CSV / Excel"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid #10B981",
                  background: "#ECFDF5",
                  color: "#065F46",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 1px 3px rgba(16,185,129,0.15)",
                }}
              >
                <Download size={15} /> Quick CSV
              </button>

              <a
                href="/reports"
                title="Open Enterprise Reports Center"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid var(--border, #DCE3E0)",
                  background: "var(--panel, #ffffff)",
                  color: "var(--color-text, #18231F)",
                  fontSize: "13px",
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                <ExternalLink size={15} /> Reports Center
              </a>

              <button
                onClick={() => setCreateModalOpen(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--color-primary, #087A5B)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 2px 6px rgba(8,122,91,0.3)",
                }}
              >
                <Plus size={16} /> New Master Task
              </button>

              <button
                onClick={loadData}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid var(--border, #DCE3E0)",
                  background: "var(--panel, #ffffff)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <RefreshCw size={15} /> Refresh
              </button>
            </div>
          }
        />

        {/* Top Metric Bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "14px",
            marginBottom: "20px",
          }}
        >
          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "12px", padding: "16px 18px", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Master Client Tasks</span>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "var(--color-text, #18231F)", marginTop: "4px" }}>{stats.total}</div>
            <div style={{ fontSize: "12px", color: "var(--color-primary, #087A5B)", fontWeight: 600, marginTop: "2px" }}>Across {clients.length} Active Clients</div>
          </div>

          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "12px", padding: "16px 18px", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "#DC2626", textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: "4px" }}>
              <Flame size={13} /> Urgent Priority
            </span>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#DC2626", marginTop: "4px" }}>{stats.urgent}</div>
            <div style={{ fontSize: "12px", color: "var(--color-text-muted, #718096)", marginTop: "2px" }}>+{stats.high} High Priority</div>
          </div>

          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "12px", padding: "16px 18px", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "#D97706", textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: "4px" }}>
              <Clock size={13} /> Pending Review / Q.A.
            </span>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#D97706", marginTop: "4px" }}>{stats.inReview}</div>
            <div style={{ fontSize: "12px", color: "var(--color-text-muted, #718096)", marginTop: "2px" }}>Ready for client sign-off</div>
          </div>

          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "12px", padding: "16px 18px", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-primary, #087A5B)", textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: "4px" }}>
              <CheckCircle2 size={13} /> Deliverable Volume
            </span>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "var(--color-primary, #087A5B)", marginTop: "4px" }}>
              {stats.totalCompletedQty} <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--color-text-muted, #718096)" }}>/ {stats.totalAssignedQty} Units</span>
            </div>
            <div style={{ fontSize: "12px", color: "var(--color-primary, #087A5B)", fontWeight: 600, marginTop: "2px" }}>{stats.progress}% Overall Quota Delivered</div>
          </div>
        </div>

        {/* Filter Bar */}
        <div
          style={{
            background: "var(--panel, #ffffff)",
            border: "1px solid var(--border, #DCE3E0)",
            borderRadius: "12px",
            padding: "14px 18px",
            marginBottom: "20px",
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 1px 3px rgba(24,35,31,0.05)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", flex: 1 }}>
            <div style={{ position: "relative", minWidth: "220px", flex: "1 1 200px" }}>
              <Search size={15} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted, #718096)" }} />
              <input
                type="text"
                placeholder="Search master tasks, clients, units..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px 8px 32px",
                  borderRadius: "8px",
                  border: "1px solid var(--border2, #CBD5E1)",
                  background: "var(--panel2, #F8FAF9)",
                  color: "var(--color-text, #18231F)",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
            </div>

            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border2, #CBD5E1)",
                background: "var(--panel2, #F8FAF9)",
                color: "var(--color-text, #18231F)",
                fontSize: "13px",
                cursor: "pointer",
                maxWidth: "200px",
              }}
            >
              <option value="all">All Clients ({clients.length})</option>
              {clients.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border2, #CBD5E1)",
                background: "var(--panel2, #F8FAF9)",
                color: "var(--color-text, #18231F)",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              <option value="all">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Normal">Normal</option>
              <option value="Low">Low</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border2, #CBD5E1)",
                background: "var(--panel2, #F8FAF9)",
                color: "var(--color-text, #18231F)",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              <option value="all">All Statuses</option>
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="In Review">In Review</option>
              <option value="Changes Requested">Changes Requested</option>
              <option value="Approved">Approved</option>
              <option value="Completed">Completed</option>
              <option value="Published">Published</option>
            </select>

            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border2, #CBD5E1)",
                background: "var(--panel2, #F8FAF9)",
                color: "var(--color-text, #18231F)",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              <option value="all">All Departments</option>
              <option value="Operations">Operations</option>
              <option value="Web Development">Web Development</option>
              <option value="Video Editing">Video Editing</option>
              <option value="Design">Design</option>
              <option value="Digital Marketing">Digital Marketing</option>
              <option value="Accounts">Accounts</option>
              <option value="HR">HR</option>
              <option value="Business Development">Business Development</option>
              <option value="General">General</option>
            </select>
          </div>

          <div style={{ display: "flex", background: "var(--panel2, #F1F5F3)", padding: "3px", borderRadius: "10px", border: "1px solid var(--border, #DCE3E0)" }}>
            <button
              onClick={() => setViewMode("matrix")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                borderRadius: "7px",
                border: 0,
                background: viewMode === "matrix" ? "var(--color-primary, #087A5B)" : "transparent",
                color: viewMode === "matrix" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Briefcase size={14} /> Matrix
            </button>
            <button
              onClick={() => setViewMode("calendar")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                borderRadius: "7px",
                border: 0,
                background: viewMode === "calendar" ? "var(--color-primary, #087A5B)" : "transparent",
                color: viewMode === "calendar" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Calendar size={14} /> Calendar
            </button>
            <button
              onClick={() => setViewMode("grouped")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                borderRadius: "7px",
                border: 0,
                background: viewMode === "grouped" ? "var(--color-primary, #087A5B)" : "transparent",
                color: viewMode === "grouped" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Layers size={14} /> Grouped
            </button>
            <button
              onClick={() => setViewMode("table")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                borderRadius: "7px",
                border: 0,
                background: viewMode === "table" ? "var(--color-primary, #087A5B)" : "transparent",
                color: viewMode === "table" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <List size={14} /> Table
            </button>
          </div>
        </div>

        {/* VIEW 1: MATRIX VIEW (By Priority) */}
        {viewMode === "matrix" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
            {PRIORITY_ORDER.map((pri) => {
              const columnTasks = filteredTasks.filter((t) => (t.priority || "Normal") === pri);
              const conf = PRIORITY_COLORS[pri];

              return (
                <div
                  key={pri}
                  style={{
                    background: "var(--panel, #ffffff)",
                    border: `1px solid var(--border, #DCE3E0)`,
                    borderRadius: "14px",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    boxShadow: "0 1px 3px rgba(24,35,31,0.05)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `2px solid ${conf.border}`, paddingBottom: "10px" }}>
                    <h3 style={{ margin: 0, fontSize: "14.5px", fontWeight: 800, color: conf.text }}>{pri} Priority</h3>
                    <span style={{ fontSize: "11px", fontWeight: 800, color: conf.text, background: conf.bg, border: `1px solid ${conf.border}`, padding: "2px 8px", borderRadius: "99px" }}>
                      {columnTasks.length}
                    </span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto", maxHeight: "680px" }}>
                    {columnTasks.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "24px 10px", color: "var(--color-text-muted, #718096)", fontSize: "12.5px" }}>
                        No {pri.toLowerCase()} tasks in queue.
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <div
                          key={task.id}
                          onClick={() => setDetailTask(task)}
                          style={{
                            background: "var(--panel, #ffffff)",
                            border: `1.5px solid var(--border, #DCE3E0)`,
                            borderRadius: "10px",
                            padding: "12px",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                            transition: "all 0.15s ease",
                            boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "6px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-primary, #087A5B)", background: "var(--color-primary-subtle, #E7F3EE)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--color-brand-border, #B2D8CB)" }}>
                                {task.client_name || "Client"}
                              </span>
                              {task.code && (
                                <span style={{ fontSize: "10.5px", fontWeight: 700, fontFamily: "monospace", color: "var(--color-text-secondary, #4A5568)", background: "var(--panel2, #F1F5F3)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--border, #DCE3E0)" }}>
                                  {task.code}
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: STATUS_COLORS[task.status]?.bg || "#F1F5F9", color: STATUS_COLORS[task.status]?.text || "#475569" }}>
                              {task.status}
                            </span>
                          </div>

                          <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-text, #18231F)", lineHeight: "1.3" }}>
                            {task.title}
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--color-text-muted, #718096)", borderTop: "1px solid var(--border2, #F1F5F3)", paddingTop: "8px" }}>
                            <span style={{ fontWeight: 600 }}>
                              {task.completed_quantity || 0} / {task.assigned_quantity || 1} {task.unit}
                            </span>
                            {task.due_date && <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><Calendar size={11} /> {task.due_date.slice(0, 10)}</span>}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 2: RESPONSIVE CALENDAR VIEW */}
        {viewMode === "calendar" && (
          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "14px", padding: "16px 20px", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            {/* Header & Sub-view Switch */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <h2 style={{ fontSize: "18px", fontWeight: 800, margin: 0, color: "var(--color-text, #18231F)" }}>
                  {calendarDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </h2>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--color-text-muted, #718096)" }}>
                  ({filteredTasks.length} master deliverables)
                </span>
              </div>

              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                {/* Grid vs Agenda Toggle */}
                <div style={{ display: "flex", background: "var(--panel2, #F8FAF9)", borderRadius: "8px", border: "1px solid var(--border, #DCE3E0)", padding: "2px" }}>
                  <button
                    type="button"
                    onClick={() => setCalendarSubView("grid")}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: "none",
                      background: calendarSubView === "grid" ? "var(--color-primary, #087A5B)" : "transparent",
                      color: calendarSubView === "grid" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Month Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarSubView("agenda")}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: "none",
                      background: calendarSubView === "agenda" ? "var(--color-primary, #087A5B)" : "transparent",
                      color: calendarSubView === "agenda" ? "#fff" : "var(--color-text-secondary, #4A5568)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Day Agenda
                  </button>
                </div>

                <div style={{ display: "flex", gap: "4px" }}>
                  <button
                    onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                    style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", color: "var(--color-text, #18231F)", padding: "6px 10px", borderRadius: "8px", cursor: "pointer", display: "grid", placeItems: "center" }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setCalendarDate(new Date())}
                    style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", color: "var(--color-text, #18231F)", padding: "6px 12px", borderRadius: "8px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                    style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", color: "var(--color-text, #18231F)", padding: "6px 10px", borderRadius: "8px", cursor: "pointer", display: "grid", placeItems: "center" }}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* MONTH GRID (Smooth Responsive Scroll Container for Mobile) */}
            {calendarSubView === "grid" ? (
              <div style={{ width: "100%", overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: "8px" }}>
                <div style={{ minWidth: "680px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px", marginBottom: "6px", textAlign: "center" }}>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                      <div key={day} style={{ fontSize: "11px", fontWeight: 800, color: "var(--color-text-muted, #718096)", textTransform: "uppercase", padding: "6px" }}>
                        {day}
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px" }}>
                    {calendarDays.map((item, idx) => {
                      const dayTasks = tasksByDate[item.dateStr] || [];
                      const isToday = item.dateStr === new Date().toISOString().slice(0, 10);
                      const isSelectedDate = selectedCalendarDate === item.dateStr;

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            setSelectedCalendarDate(item.dateStr);
                            if (dayTasks.length > 0) {
                              setSelectedDayTask(dayTasks[0]);
                            } else {
                              setSelectedDayTask(null);
                            }
                            setIsDayInspectorModalOpen(true);
                          }}
                          style={{
                            minHeight: "105px",
                            background: isSelectedDate ? "var(--color-primary-subtle, #E7F3EE)" : item.isCurrentMonth ? "var(--panel, #ffffff)" : "var(--panel2, #F8FAF9)",
                            border: isSelectedDate ? "2px solid var(--color-primary, #087A5B)" : isToday ? "2px solid var(--color-brand-border, #B2D8CB)" : "1px solid var(--border, #DCE3E0)",
                            borderRadius: "10px",
                            padding: "8px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                            opacity: item.isCurrentMonth ? 1 : 0.65,
                            cursor: "pointer",
                            boxShadow: isSelectedDate ? "0 3px 10px rgba(8,122,91,0.18)" : "none",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: "12px", fontWeight: isToday || isSelectedDate ? 800 : 600, color: isSelectedDate || isToday ? "var(--color-primary, #087A5B)" : "var(--color-text, #18231F)" }}>
                              {item.date.getDate()}
                            </span>
                            {dayTasks.length > 0 && (
                              <span style={{ fontSize: "10px", fontWeight: 800, color: "var(--color-primary, #087A5B)", background: isSelectedDate ? "#ffffff" : "var(--color-primary-subtle, #E7F3EE)", padding: "1px 6px", borderRadius: "99px" }}>
                                {dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"}
                              </span>
                            )}
                          </div>

                          <div style={{ display: "flex", flexDirection: "column", gap: "4px", overflowY: "auto", maxHeight: "110px" }}>
                            {dayTasks.map((t) => (
                              <div
                                key={t.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCalendarDate(item.dateStr);
                                  setSelectedDayTask(t);
                                  setIsDayInspectorModalOpen(true);
                                }}
                                style={{
                                  background: selectedDayTask?.id === t.id ? "var(--color-primary, #087A5B)" : PRIORITY_COLORS[t.priority || "Normal"].bg,
                                  color: selectedDayTask?.id === t.id ? "#ffffff" : "var(--color-text, #18231F)",
                                  border: `1px solid ${selectedDayTask?.id === t.id ? "var(--color-primary, #087A5B)" : PRIORITY_COLORS[t.priority || "Normal"].border}`,
                                  borderRadius: "6px",
                                  padding: "4px 6px",
                                  fontSize: "11px",
                                  cursor: "pointer",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "2px",
                                  boxShadow: selectedDayTask?.id === t.id ? "0 2px 6px rgba(8,122,91,0.25)" : "none",
                                }}
                                title={`${t.client_name}: ${t.title} (${t.status})`}
                              >
                                <div style={{ fontWeight: 700, color: selectedDayTask?.id === t.id ? "#ffffff" : "var(--color-text, #18231F)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {t.client_name}: {t.title}
                                </div>
                                <div style={{ fontSize: "10px", color: selectedDayTask?.id === t.id ? "#E7F3EE" : "var(--color-text-muted, #718096)", display: "flex", justifyContent: "space-between" }}>
                                  <span>{t.completed_quantity || 0}/{t.assigned_quantity || 1} {t.unit}</span>
                                  <span style={{ fontWeight: 700, color: selectedDayTask?.id === t.id ? "#ffffff" : (STATUS_COLORS[t.status]?.text || "var(--color-text, #18231F)") }}>{t.status}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* AGENDA DAY VIEW */
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {Object.keys(tasksByDate).length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 16px", color: "var(--color-text-muted, #718096)", fontSize: "13px" }}>
                    No master deliverables scheduled for this month.
                  </div>
                ) : (
                  Object.entries(tasksByDate)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([dateStr, dateTasks]) => (
                      <div key={dateStr} style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 16px" }}>
                        <div
                          onClick={() => {
                            setSelectedCalendarDate(dateStr);
                            if (dateTasks.length > 0) setSelectedDayTask(dateTasks[0]);
                            else setSelectedDayTask(null);
                            setIsDayInspectorModalOpen(true);
                          }}
                          style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px", fontWeight: 800, fontSize: "13.5px", color: "var(--color-primary, #087A5B)", cursor: "pointer" }}
                        >
                          <CalendarDays size={16} />
                          <span>{new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                          <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "99px", background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", color: "var(--color-text-muted, #718096)" }}>
                            {dateTasks.length} {dateTasks.length === 1 ? "deliverable" : "deliverables"}
                          </span>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "10px" }}>
                          {dateTasks.map((t) => (
                            <div
                              key={t.id}
                              onClick={() => {
                                setSelectedCalendarDate(dateStr);
                                setSelectedDayTask(t);
                                setIsDayInspectorModalOpen(true);
                              }}
                              style={{
                                background: "var(--panel, #ffffff)",
                                border: `1px solid var(--border, #DCE3E0)`,
                                borderRadius: "8px",
                                padding: "10px 12px",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                gap: "6px",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-primary, #087A5B)" }}>{t.client_name}</span>
                                <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: STATUS_COLORS[t.status]?.bg || "#F1F5F9", color: STATUS_COLORS[t.status]?.text || "#475569" }}>
                                  {t.status}
                                </span>
                              </div>
                              <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-text, #18231F)" }}>{t.title}</div>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px", color: "var(--color-text-muted, #718096)" }}>
                                <span>{t.completed_quantity || 0} / {t.assigned_quantity || 1} {t.unit}</span>
                                <span style={{ color: PRIORITY_COLORS[t.priority || "Normal"].text, fontWeight: 700 }}>{t.priority}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: GROUPED VIEW (By Client) */}
        {viewMode === "grouped" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {Object.entries(tasksByClient).map(([clientId, group]) => {
              const cName = group.client?.name || group.tasks[0]?.client_name || "Client";
              const cTasks = group.tasks;
              const completedCount = cTasks.filter((t) => t.status === "Completed" || t.status === "Published").length;
              const urgentCount = cTasks.filter((t) => t.priority === "Urgent").length;

              return (
                <div
                  key={clientId}
                  style={{
                    background: "var(--panel, #ffffff)",
                    border: "1px solid var(--border, #DCE3E0)",
                    borderRadius: "14px",
                    overflow: "hidden",
                    boxShadow: "0 1px 3px rgba(24,35,31,0.05)",
                  }}
                >
                  <div style={{ padding: "16px 20px", background: "var(--panel2, #F8FAF9)", borderBottom: "1px solid var(--border, #DCE3E0)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "var(--color-primary, #087A5B)", display: "grid", placeItems: "center", color: "#fff", fontWeight: 800, fontSize: "16px" }}>
                        {cName.charAt(0)}
                      </div>
                      <div>
                        <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "var(--color-text, #18231F)" }}>{cName}</h3>
                        <div style={{ fontSize: "12px", color: "var(--color-text-muted, #718096)", display: "flex", gap: "12px", marginTop: "2px" }}>
                          <span>Industry: {group.client?.industry || "General"}</span>
                          {group.client?.contact_person?.name && <span>Contact: {group.client.contact_person.name}</span>}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      {urgentCount > 0 && (
                        <span style={{ fontSize: "11.5px", fontWeight: 700, padding: "3px 8px", borderRadius: "6px", background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
                          {urgentCount} Urgent
                        </span>
                      )}
                      <span style={{ fontSize: "12px", fontWeight: 700, padding: "4px 10px", borderRadius: "8px", background: "#E7F5EE", color: "#16855B", border: "1px solid #B2D8CB" }}>
                        {completedCount} / {cTasks.length} Done
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: "16px 20px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "12px" }}>
                    {cTasks.length === 0 ? (
                      <div style={{ color: "var(--color-text-muted, #718096)", fontSize: "12.5px" }}>No master deliverables currently assigned for this client.</div>
                    ) : (
                      cTasks.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => setDetailTask(t)}
                          style={{
                            background: "var(--panel, #ffffff)",
                            border: `1px solid var(--border, #DCE3E0)`,
                            borderRadius: "10px",
                            padding: "14px",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                            boxShadow: "0 2px 4px rgba(0,0,0,0.03)",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: PRIORITY_COLORS[t.priority || "Normal"].text, background: PRIORITY_COLORS[t.priority || "Normal"].bg, border: `1px solid ${PRIORITY_COLORS[t.priority || "Normal"].border}`, padding: "2px 6px", borderRadius: "4px" }}>
                              {t.priority}
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: STATUS_COLORS[t.status]?.text || "#475569", background: STATUS_COLORS[t.status]?.bg || "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>
                              {t.status}
                            </span>
                          </div>
                          <div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--color-text, #18231F)" }}>{t.title}</div>
                          <div style={{ fontSize: "12px", color: "var(--color-text-muted, #718096)", display: "flex", justifyContent: "space-between" }}>
                            <span>Dept: {t.department_category || "General"}</span>
                            <span>{t.completed_quantity || 0}/{t.assigned_quantity || 1} {t.unit}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 4: TABLE VIEW */}
        {viewMode === "table" && (
          <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "14px", overflow: "hidden", boxShadow: "0 1px 3px rgba(24,35,31,0.05)" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ background: "var(--panel2, #F8FAF9)", borderBottom: "1px solid var(--border, #DCE3E0)", textAlign: "left" }}>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Client</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Master Deliverable</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Priority</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Status</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Department</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Progress</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700 }}>Due Date</th>
                    <th style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)", fontWeight: 700, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: "40px 16px", textAlign: "center", color: "var(--color-text-muted, #718096)" }}>
                        No master client tasks match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setDetailTask(t)}
                        style={{
                          borderBottom: "1px solid var(--border, #DCE3E0)",
                          cursor: "pointer",
                          transition: "background 0.15s ease",
                        }}
                      >
                        <td style={{ padding: "12px 16px", fontWeight: 700, color: "var(--color-primary, #087A5B)" }}>
                          {t.client_name || "General"}
                        </td>
                        <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--color-text, #18231F)" }}>
                          {t.code && (
                            <span style={{ fontSize: "11px", fontWeight: 700, fontFamily: "monospace", color: "var(--color-text-secondary, #4A5568)", background: "var(--panel2, #F1F5F3)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--border, #DCE3E0)", marginRight: "8px" }}>
                              {t.code}
                            </span>
                          )}
                          {t.title}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <span style={{ fontSize: "11.5px", fontWeight: 700, padding: "2px 8px", borderRadius: "6px", background: PRIORITY_COLORS[t.priority || "Normal"].bg, color: PRIORITY_COLORS[t.priority || "Normal"].text, border: `1px solid ${PRIORITY_COLORS[t.priority || "Normal"].border}` }}>
                            {t.priority}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <span style={{ fontSize: "11.5px", fontWeight: 700, color: STATUS_COLORS[t.status]?.text || "var(--color-text, #18231F)" }}>
                            {t.status}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px", color: "var(--color-text-secondary, #4A5568)" }}>
                          {t.department_category || "General"}
                        </td>
                        <td style={{ padding: "12px 16px", fontWeight: 700, color: "var(--color-primary, #087A5B)" }}>
                          {t.completed_quantity || 0} / {t.assigned_quantity || 1} {t.unit}
                        </td>
                        <td style={{ padding: "12px 16px", color: "var(--color-text-muted, #718096)" }}>
                          {t.due_date ? t.due_date.slice(0, 10) : "No deadline"}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right" }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleIncrement(t.id, 1);
                            }}
                            style={{
                              padding: "4px 8px",
                              borderRadius: "6px",
                              background: "#E7F5EE",
                              border: "1px solid #B2D8CB",
                              color: "#087A5B",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            +1 Done
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CLIENT TASK & DELIVERABLE REPORT CENTER MODAL */}
        {reportModalOpen && (
          <Modal
            size="xl"
            eyebrow="ENTERPRISE AUDIT & DELIVERABLE REPORTS"
            title="Client Tasks & Deliverables Report"
            onClose={() => setReportModalOpen(false)}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "4px" }}>
              {/* Presets and Filter Controls */}
              <div
                style={{
                  background: "var(--panel2, #F8FAF9)",
                  border: "1px solid var(--border, #DCE3E0)",
                  borderRadius: "12px",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {/* Presets Row */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--color-text-secondary, #4A5568)", marginRight: "4px" }}>
                    Quick Periods:
                  </span>
                  {[
                    { key: "salaryCycle", label: "Salary Cycle (26th–25th)" },
                    { key: "today", label: "Today" },
                    { key: "week", label: "Last 7 Days" },
                    { key: "month", label: "Calendar Month" },
                    { key: "all", label: "All Time" },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => applyDatePreset(p.key as any)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: 600,
                        border: "1px solid var(--border, #DCE3E0)",
                        background: "var(--panel, #ffffff)",
                        color: "var(--color-text, #18231F)",
                        cursor: "pointer",
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Date Inputs & Filter Selectors */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "10px",
                    alignItems: "end",
                  }}
                >
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    From Date
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={(e) => setReportStartDate(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    To Date
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Date Field to Filter
                    <select
                      value={reportDateMode}
                      onChange={(e) => setReportDateMode(e.target.value as any)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    >
                      <option value="any">Any Date in Range</option>
                      <option value="dueDate">To Be Done By (Due Date)</option>
                      <option value="assignDate">Task Assign Date</option>
                      <option value="completionDate">Completion Date</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Client
                    <select
                      value={reportClient}
                      onChange={(e) => setReportClient(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    >
                      <option value="all">All Clients ({clients.length})</option>
                      {clients.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Department
                    <select
                      value={reportDepartment}
                      onChange={(e) => setReportDepartment(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    >
                      <option value="all">All Departments</option>
                      <option value="Video Editing">Video Editing</option>
                      <option value="Development">Development</option>
                      <option value="Digital Marketing">Digital Marketing</option>
                      <option value="Design">Design</option>
                      <option value="HR">HR</option>
                      <option value="General">General</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Assigned Person
                    <select
                      value={reportAssignee}
                      onChange={(e) => setReportAssignee(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    >
                      <option value="all">All Staff ({allAssignees.length})</option>
                      {allAssignees.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Status
                    <select
                      value={reportStatus}
                      onChange={(e) => setReportStatus(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    >
                      <option value="all">All Statuses</option>
                      <option value="Completed">Completed / Published</option>
                      <option value="In Progress">In Progress</option>
                      <option value="In Review">In Review</option>
                      <option value="Assigned">Assigned / Backlog</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)" }}>
                    Search Text
                    <input
                      type="text"
                      placeholder="Filter title or code..."
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", fontSize: "12.5px" }}
                    />
                  </label>
                </div>
              </div>

              {/* Summary Stats Cards */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: "10px",
                }}
              >
                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)", textTransform: "uppercase" }}>Time Period</div>
                  <div style={{ fontSize: "13px", fontWeight: 800, color: "var(--color-primary, #087A5B)", marginTop: "3px" }}>
                    {reportStartDate && reportEndDate ? `${reportStartDate} → ${reportEndDate}` : "All Time"}
                  </div>
                </div>

                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-text-muted, #718096)", textTransform: "uppercase" }}>Tasks In Period</div>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "var(--color-text, #18231F)", marginTop: "2px" }}>
                    {reportStats.total}
                  </div>
                </div>

                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#16855B", textTransform: "uppercase" }}>Completed / Done</div>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "#16855B", marginTop: "2px" }}>
                    {reportStats.completed} <span style={{ fontSize: "12px", fontWeight: 600 }}>({reportStats.completionPct}%)</span>
                  </div>
                </div>

                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#D97706", textTransform: "uppercase" }}>Pending / In Progress</div>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "#D97706", marginTop: "2px" }}>
                    {reportStats.pending}
                  </div>
                </div>

                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#2563EB", textTransform: "uppercase" }}>Total Time Logged</div>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "#2563EB", marginTop: "2px" }}>
                    {reportStats.totalActualHours} hrs
                  </div>
                </div>

                <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px 14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-primary, #087A5B)", textTransform: "uppercase" }}>Deliverables Delivered</div>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "var(--color-primary, #087A5B)", marginTop: "2px" }}>
                    {reportStats.totalDeliveredUnits} <span style={{ fontSize: "12px", color: "var(--color-text-muted)" }}>/ {reportStats.totalTargetUnits} Units</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--color-text-secondary, #4A5568)" }}>
                  Showing {reportFilteredTasks.length} task records
                </span>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={handleDownloadReportCSV}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: "var(--color-primary, #087A5B)",
                      color: "#ffffff",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: "0 2px 6px rgba(8,122,91,0.25)",
                    }}
                  >
                    <Download size={14} /> Download Tasks CSV / Excel
                  </button>

                  <button
                    type="button"
                    onClick={exportClientSummaryCSV}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #3B82F6",
                      background: "#EFF6FF",
                      color: "#1E40AF",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <FileSpreadsheet size={14} /> Client Summary CSV
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid var(--border, #DCE3E0)",
                      background: "var(--panel, #ffffff)",
                      color: "var(--color-text, #18231F)",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Printer size={14} /> Print / PDF
                  </button>
                </div>
              </div>

              {/* Table Preview Container */}
              <div
                style={{
                  maxHeight: "50vh",
                  overflowY: "auto",
                  border: "1px solid var(--border, #DCE3E0)",
                  borderRadius: "10px",
                  background: "var(--panel, #ffffff)",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", textAlign: "left" }}>
                  <thead style={{ position: "sticky", top: 0, background: "var(--panel2, #F8FAF9)", zIndex: 1, borderBottom: "1px solid var(--border, #DCE3E0)" }}>
                    <tr>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Client</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Code</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Deliverable Title</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Dept</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Assigned Person</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Assign Date</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>To Be Done By</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Task Done By</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Done Date</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Status</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Priority</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Progress Units</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, color: "var(--color-text-muted)" }}>Actual Time Logged</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportFilteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={13} style={{ padding: "30px", textAlign: "center", color: "var(--color-text-muted)" }}>
                          No tasks found for the selected time period and filter criteria.
                        </td>
                      </tr>
                    ) : (
                      reportFilteredTasks.map((t) => {
                        const isDone = ["Completed", "Published", "Approved"].includes(t.status);
                        const assignDateStr = (t as any).assigned_date ? String((t as any).assigned_date).slice(0, 10) : ((t as any).createdAt ? String((t as any).createdAt).slice(0, 10) : "N/A");
                        const dueDateStr = t.due_date ? t.due_date.slice(0, 10) : "N/A";
                        const completedDateStr = (t as any).completed_at ? String((t as any).completed_at).slice(0, 10) : (isDone ? "Done" : "In Progress");
                        const assignedPerson = (t as any).employee_name || (t as any).assigned_to_name || "Unassigned";
                        const doneByPerson = isDone ? assignedPerson : "—";
                        const totalSecs = (t as any).total_time_spent_seconds || (t as any).total_time_spent || 0;
                        const actHours = Math.max((t as any).actual_hours || 0, Math.round((totalSecs / 3600) * 10) / 10);
                        const timeFmt = `${Math.floor(totalSecs / 3600)}h ${Math.floor((totalSecs % 3600) / 60)}m`;

                        return (
                          <tr key={t.id} style={{ borderBottom: "1px solid var(--border, #DCE3E0)" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 700, color: "var(--color-primary, #087A5B)" }}>
                              {t.client_name || "General"}
                            </td>
                            <td style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: "11px" }}>
                              {t.code || "—"}
                            </td>
                            <td style={{ padding: "8px 12px", fontWeight: 600, maxWidth: "240px" }}>
                              {t.title}
                            </td>
                            <td style={{ padding: "8px 12px", color: "var(--color-text-secondary)" }}>
                              {t.department_category || "General"}
                            </td>
                            <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                              {assignedPerson}
                            </td>
                            <td style={{ padding: "8px 12px", color: "var(--color-text-muted)" }}>
                              {assignDateStr}
                            </td>
                            <td style={{ padding: "8px 12px", color: "var(--color-text-muted)" }}>
                              {dueDateStr}
                            </td>
                            <td style={{ padding: "8px 12px", color: isDone ? "#16855B" : "var(--color-text-muted)", fontWeight: isDone ? 700 : 400 }}>
                              {doneByPerson}
                            </td>
                            <td style={{ padding: "8px 12px", color: "var(--color-text-muted)" }}>
                              {completedDateStr}
                            </td>
                            <td style={{ padding: "8px 12px" }}>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: STATUS_COLORS[t.status]?.text || "#475569", background: STATUS_COLORS[t.status]?.bg || "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>
                                {t.status}
                              </span>
                            </td>
                            <td style={{ padding: "8px 12px" }}>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: PRIORITY_COLORS[t.priority || "Normal"].text, background: PRIORITY_COLORS[t.priority || "Normal"].bg, padding: "2px 6px", borderRadius: "4px" }}>
                                {t.priority}
                              </span>
                            </td>
                            <td style={{ padding: "8px 12px", fontWeight: 700, color: "var(--color-primary, #087A5B)" }}>
                              {t.completed_quantity || 0} / {t.assigned_quantity || 1} {t.unit}
                            </td>
                            <td style={{ padding: "8px 12px", fontWeight: 700, color: "#2563EB" }}>
                              {actHours > 0 ? `${actHours}h` : timeFmt !== "0h 0m" ? timeFmt : "0h"}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </Modal>
        )}

        {/* CREATE MASTER CLIENT TASK MODAL */}
        {createModalOpen && (
          <Modal title="Create New Master Client Deliverable" onClose={() => setCreateModalOpen(false)}>
            <form onSubmit={handleCreateMasterTask} className="modal-form" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <label>
                Client / Account *
                <select
                  value={newTaskForm.client}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, client: e.target.value })}
                  required
                >
                  <option value="" disabled>Select Client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Deliverable Title *
                <input
                  type="text"
                  placeholder="e.g. Monthly 20 Reels Package / 15 Banner Creatives"
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                  required
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label>
                  Deliverable Quantity
                  <input
                    type="number"
                    min="1"
                    value={newTaskForm.assigned_quantity}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, assigned_quantity: parseInt(e.target.value, 10) || 1 })}
                    required
                  />
                </label>

                <label>
                  Deliverable Unit
                  <select
                    value={newTaskForm.unit}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, unit: e.target.value })}
                  >
                    <option value="Reels">Reels</option>
                    <option value="Posts">Posts</option>
                    <option value="Creatives">Creatives</option>
                    <option value="Videos">Videos</option>
                    <option value="Tasks">Tasks</option>
                    <option value="Articles">Articles</option>
                  </select>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label>
                  Priority
                  <select
                    value={newTaskForm.priority}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, priority: e.target.value as WorkPriority })}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Low">Low</option>
                  </select>
                </label>

                <label>
                  Department
                  <select
                    value={newTaskForm.department_category}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, department_category: e.target.value })}
                  >
                    <option value="Operations">Operations</option>
                    <option value="Web Development">Web Development</option>
                    <option value="Video Editing">Video Editing</option>
                    <option value="Design">Design</option>
                    <option value="Digital Marketing">Digital Marketing</option>
                    <option value="Accounts">Accounts</option>
                    <option value="HR">HR</option>
                    <option value="Business Development">Business Development</option>
                    <option value="General">General</option>
                  </select>
                </label>
              </div>

              <label>
                Deliverable Due Date
                <input
                  type="date"
                  value={newTaskForm.due_date}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, due_date: e.target.value })}
                  required
                />
              </label>

              <label>
                Scope & Deliverable Description
                <textarea
                  rows={3}
                  placeholder="Details and guidelines for this master client goal..."
                  value={newTaskForm.description}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, description: e.target.value })}
                />
              </label>

              <PrimaryButton type="submit" disabled={creatingTask}>
                {creatingTask ? "Creating Master Deliverable..." : "Save Master Client Task"}
              </PrimaryButton>
            </form>
          </Modal>
        )}

        {/* TASK DETAIL MODAL */}
        {detailTask && (
          <Modal title={`Task Details: ${detailTask.title}`} onClose={() => setDetailTask(null)}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--color-primary, #087A5B)", background: "var(--color-primary-subtle, #E7F3EE)", padding: "4px 10px", borderRadius: "8px", border: "1px solid var(--color-brand-border, #B2D8CB)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Briefcase size={13} /> {detailTask.client_name}
                </span>

                <div style={{ display: "flex", gap: "8px" }}>
                  <select
                    value={detailTask.priority || "Normal"}
                    onChange={(e) => handleQuickPriorityChange(detailTask.id, e.target.value as WorkPriority)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "6px",
                      background: PRIORITY_COLORS[detailTask.priority || "Normal"].bg,
                      color: PRIORITY_COLORS[detailTask.priority || "Normal"].text,
                      border: `1px solid ${PRIORITY_COLORS[detailTask.priority || "Normal"].border}`,
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Normal">Normal</option>
                    <option value="Low">Low</option>
                  </select>

                  <select
                    value={detailTask.status}
                    onChange={(e) => handleQuickStatusChange(detailTask.id, e.target.value as WorkStatus)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "6px",
                      background: STATUS_COLORS[detailTask.status]?.bg || "var(--panel2, #F8FAF9)",
                      color: STATUS_COLORS[detailTask.status]?.text || "var(--color-text, #18231F)",
                      border: `1px solid ${STATUS_COLORS[detailTask.status]?.border || "var(--border, #DCE3E0)"}`,
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Changes Requested">Changes Requested</option>
                    <option value="Approved">Approved</option>
                    <option value="Completed">Completed</option>
                    <option value="Published">Published</option>
                  </select>
                </div>
              </div>

              {detailTask.description && (
                <div style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", padding: "12px", borderRadius: "8px", fontSize: "13px", color: "var(--color-text, #18231F)", lineHeight: "1.5" }}>
                  {detailTask.description}
                </div>
              )}

              <div style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-text, #18231F)" }}>Deliverable Progress</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button
                      onClick={() => handleIncrement(detailTask.id, -1)}
                      style={{ padding: "4px 10px", borderRadius: "6px", background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", color: "var(--color-text, #18231F)", cursor: "pointer", fontWeight: 700 }}
                    >
                      -1
                    </button>
                    <strong style={{ fontSize: "15px", color: "var(--color-primary, #087A5B)" }}>
                      {detailTask.completed_quantity || 0} / {detailTask.assigned_quantity || 1} {detailTask.unit}
                    </strong>
                    <button
                      onClick={() => handleIncrement(detailTask.id, 1)}
                      style={{ padding: "4px 10px", borderRadius: "6px", background: "var(--color-primary, #087A5B)", border: "1px solid var(--color-primary, #087A5B)", color: "#ffffff", cursor: "pointer", fontWeight: 700 }}
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--border, #DCE3E0)", paddingTop: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <h4 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "var(--color-text, #18231F)", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Paperclip size={15} color="var(--color-primary, #087A5B)" />
                    Task Assets and Documents ({detailTask.attachments?.length || 0})
                  </h4>
                  <button
                    onClick={() => setUploadModalOpen(true)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "5px 10px",
                      borderRadius: "6px",
                      background: "var(--color-primary-subtle, #E7F3EE)",
                      border: "1px solid var(--color-brand-border, #B2D8CB)",
                      color: "var(--color-primary, #087A5B)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Upload size={13} /> Upload Asset
                  </button>
                </div>

                {(!detailTask.attachments || detailTask.attachments.length === 0) ? (
                  <p style={{ fontSize: "12px", color: "var(--color-text-muted, #718096)", margin: 0 }}>
                    No asset files attached yet. Click upload to attach deliverables.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {detailTask.attachments.map((att, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          background: "var(--panel2, #F8FAF9)",
                          border: "1px solid var(--border, #DCE3E0)",
                        }}
                      >
                        <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--color-text, #18231F)", display: "flex", alignItems: "center", gap: "6px" }}>
                          <FileText size={14} color="var(--color-text-muted, #718096)" /> {att.name}
                        </span>
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            fontSize: "11.5px",
                            fontWeight: 700,
                            color: "var(--color-primary, #087A5B)",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          View / Download <ExternalLink size={12} />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Modal>
        )}

        {/* DAY TASK INSPECTOR MODAL */}
        {isDayInspectorModalOpen && selectedCalendarDate && (
          <Modal
            size="xl"
            eyebrow="CALENDAR COMMAND CENTER"
            title={`Scheduled Deliverables: ${new Date(selectedCalendarDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}`}
            onClose={() => setIsDayInspectorModalOpen(false)}
          >
            <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: "16px", alignItems: "start", marginTop: "8px" }}>
              
              {/* LEFT COLUMN: All Client Tasks on Selected Date */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "65vh", overflowY: "auto", paddingRight: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--color-text-muted, #718096)", textTransform: "uppercase" }}>
                    Tasks On Date ({(tasksByDate[selectedCalendarDate] || []).length})
                  </span>
                </div>

                {!(tasksByDate[selectedCalendarDate] && tasksByDate[selectedCalendarDate].length > 0) ? (
                  <div style={{ background: "var(--panel2, #F8FAF9)", border: "1px dashed var(--border, #DCE3E0)", borderRadius: "10px", padding: "24px 16px", textAlign: "center", color: "var(--color-text-muted, #718096)", fontSize: "13px" }}>
                    No client master tasks scheduled on {selectedCalendarDate}.
                  </div>
                ) : (
                  tasksByDate[selectedCalendarDate].map((t) => {
                    const isSelected = selectedDayTask?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedDayTask(t)}
                        style={{
                          background: isSelected ? "var(--color-primary-subtle, #E7F3EE)" : "var(--panel, #ffffff)",
                          border: `2px solid ${isSelected ? "var(--color-primary, #087A5B)" : "var(--border, #DCE3E0)"}`,
                          borderRadius: "10px",
                          padding: "12px 14px",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                          transition: "all 0.15s ease",
                          boxShadow: isSelected ? "0 2px 8px rgba(8,122,91,0.15)" : "none",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--color-primary, #087A5B)" }}>
                            {t.client_name}
                          </span>
                          {t.code && (
                            <span style={{ fontSize: "10.5px", fontWeight: 800, fontFamily: "monospace", background: "var(--panel2, #F1F5F3)", padding: "1px 6px", borderRadius: "4px" }}>
                              {t.code}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-text, #18231F)", lineHeight: "1.3" }}>
                          {t.title}
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--color-text-muted, #718096)", marginTop: "2px" }}>
                          <span>{t.completed_quantity || 0}/{t.assigned_quantity || 1} {t.unit}</span>
                          <span style={{ fontSize: "10.5px", fontWeight: 800, padding: "2px 8px", borderRadius: "20px", background: STATUS_COLORS[t.status]?.bg || "#F1F5F9", color: STATUS_COLORS[t.status]?.text || "#475569" }}>
                            {t.status}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* RIGHT COLUMN: Selected Task Details Inspector Panel */}
              <div style={{ maxHeight: "65vh", overflowY: "auto", paddingRight: "4px" }}>
                {!selectedDayTask ? (
                  <div style={{ background: "var(--panel2, #F8FAF9)", border: "1px dashed var(--border, #DCE3E0)", borderRadius: "12px", padding: "40px 20px", textAlign: "center", color: "var(--color-text-muted, #718096)", fontSize: "13.5px" }}>
                    Select any task from the left list to view details and manage deliverables.
                  </div>
                ) : (
                  <div style={{ background: "var(--panel, #ffffff)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    
                    {/* Task Title & Code Badges Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px", borderBottom: "1px solid var(--border, #DCE3E0)", paddingBottom: "12px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
                          {selectedDayTask.code && (
                            <span style={{ fontSize: "11px", fontWeight: 900, background: "#18231F", color: "#ffffff", padding: "2px 8px", borderRadius: "4px", fontFamily: "monospace" }}>
                              {selectedDayTask.code}
                            </span>
                          )}
                          <span style={{ fontSize: "11px", fontWeight: 800, background: "var(--color-primary-subtle, #E7F3EE)", color: "var(--color-primary, #087A5B)", padding: "2px 8px", borderRadius: "4px" }}>
                            {selectedDayTask.client_name}
                          </span>
                          <span style={{ fontSize: "11px", fontWeight: 800, background: PRIORITY_COLORS[selectedDayTask.priority || "Normal"].bg, color: PRIORITY_COLORS[selectedDayTask.priority || "Normal"].text, border: `1px solid ${PRIORITY_COLORS[selectedDayTask.priority || "Normal"].border}`, padding: "2px 8px", borderRadius: "4px" }}>
                            {selectedDayTask.priority} Priority
                          </span>
                          <span style={{ fontSize: "11px", fontWeight: 800, background: STATUS_COLORS[selectedDayTask.status]?.bg || "#F1F5F9", color: STATUS_COLORS[selectedDayTask.status]?.text || "#475569", padding: "2px 10px", borderRadius: "20px" }}>
                            {selectedDayTask.status}
                          </span>
                        </div>

                        <h3 style={{ fontSize: "1.15rem", fontWeight: 800, color: "var(--color-text, #18231F)", margin: "4px 0" }}>{selectedDayTask.title}</h3>
                        {selectedDayTask.description && (
                          <p style={{ fontSize: "13px", color: "var(--color-text-secondary, #4A5568)", margin: "6px 0 0", lineHeight: "1.5" }}>{selectedDayTask.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Quick Status & Progress Control Bar */}
                    <div style={{ background: "var(--panel2, #F8FAF9)", border: "1px solid var(--border, #DCE3E0)", borderRadius: "10px", padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--color-text-muted, #718096)" }}>Status:</span>
                        <select
                          value={selectedDayTask.status}
                          onChange={(e) => {
                            handleQuickStatusChange(selectedDayTask.id, e.target.value as any);
                            setSelectedDayTask((prev) => (prev ? { ...prev, status: e.target.value as any } : null));
                          }}
                          style={{ padding: "5px 8px", borderRadius: "6px", border: "1px solid var(--border2, #CBD5E1)", fontSize: "12px", fontWeight: 700, background: "#ffffff", outline: "none" }}
                        >
                          <option value="Assigned">Assigned</option>
                          <option value="In Progress">In Progress</option>
                          <option value="In Review">In Review</option>
                          <option value="Approved">Approved</option>
                          <option value="Published">Published</option>
                        </select>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--color-text-muted, #718096)" }}>Delivered:</span>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <button
                            onClick={async () => {
                              await handleIncrement(selectedDayTask.id, -1);
                              setSelectedDayTask((prev) => (prev ? { ...prev, completed_quantity: Math.max(0, (prev.completed_quantity || 0) - 1) } : null));
                            }}
                            style={{ width: "26px", height: "26px", borderRadius: "6px", border: "1px solid var(--border, #DCE3E0)", background: "#ffffff", fontWeight: 800, cursor: "pointer" }}
                          >
                            -
                          </button>
                          <span style={{ fontSize: "12.5px", fontWeight: 800, minWidth: "55px", textAlign: "center" }}>
                            {selectedDayTask.completed_quantity || 0} / {selectedDayTask.assigned_quantity || 1} {selectedDayTask.unit}
                          </span>
                          <button
                            onClick={async () => {
                              await handleIncrement(selectedDayTask.id, 1);
                              setSelectedDayTask((prev) => (prev ? { ...prev, completed_quantity: Math.min(prev.assigned_quantity || 1, (prev.completed_quantity || 0) + 1) } : null));
                            }}
                            style={{ width: "26px", height: "26px", borderRadius: "6px", border: "1px solid var(--color-primary, #087A5B)", background: "var(--color-primary, #087A5B)", color: "#ffffff", fontWeight: 800, cursor: "pointer" }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Deliverables / Milestones Breakdown Checklist */}
                    {selectedDayTask.deliverables && selectedDayTask.deliverables.length > 0 && (
                      <div>
                        <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--color-text-muted, #718096)", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "6px" }}>
                          Milestones & Deliverables ({selectedDayTask.deliverables.length})
                        </span>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "6px" }}>
                          {selectedDayTask.deliverables.map((del, dIdx) => {
                            const isDone = (del.delivered || 0) > 0 || del.status === "Completed" || del.status === "Published";
                            return (
                              <div key={dIdx} style={{ background: isDone ? "var(--color-primary-subtle, #E7F3EE)" : "var(--panel2, #F8FAF9)", border: `1px solid ${isDone ? "var(--color-brand-border, #B2D8CB)" : "var(--border, #DCE3E0)"}`, padding: "6px 10px", borderRadius: "6px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11.5px" }}>
                                <span style={{ fontWeight: 700, color: isDone ? "var(--color-primary, #087A5B)" : "var(--color-text, #18231F)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                  {isDone && <CheckCircle2 size={12} />}
                                  {del.name || del.title}
                                </span>
                                <span style={{ fontSize: "10px", fontWeight: 800, color: isDone ? "var(--color-primary, #087A5B)" : "var(--color-text-muted, #718096)" }}>
                                  {isDone ? "Done" : "Pending"}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Scope Details Footer */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: "8px", borderTop: "1px solid var(--border, #DCE3E0)", paddingTop: "10px", fontSize: "11.5px", color: "var(--color-text-muted, #718096)" }}>
                      <div>Category: <strong style={{ color: "var(--color-text, #18231F)" }}>{selectedDayTask.department_category || "General"}</strong></div>
                      <div>Est. Hours: <strong style={{ color: "var(--color-text, #18231F)" }}>{selectedDayTask.estimated_hours || 0} hrs</strong></div>
                      <div>Due Date: <strong style={{ color: "var(--color-text, #18231F)" }}>{selectedDayTask.due_date ? selectedDayTask.due_date.slice(0, 10) : "N/A"}</strong></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Modal>
        )}

        {/* Upload File Modal */}
        {uploadModalOpen && detailTask && (
          <Modal title="Upload Task Asset / Document" onClose={() => setUploadModalOpen(false)}>
            <form onSubmit={handleUploadAttachment} className="modal-form">
              <label>
                Document / Asset Name (Optional)
                <input
                  type="text"
                  placeholder="e.g. Final Video Render, Brand Banner Concept"
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                />
              </label>

              <label>
                Select File (PDF, Image, Video, Doc, Zip)
                <input
                  type="file"
                  required
                  onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
                  style={{ padding: "8px", borderRadius: "8px", border: "1px solid var(--border2, #444)", background: "rgba(0,0,0,0.2)" }}
                />
              </label>

              <PrimaryButton type="submit" disabled={uploadingFile || !selectedFile}>
                {uploadingFile ? "Uploading..." : "Upload Asset to Task"}
              </PrimaryButton>
            </form>
          </Modal>
        )}
      </div>
    </>
  );
}
