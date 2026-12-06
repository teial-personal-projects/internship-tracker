import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ClipboardList, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { AppHeader } from '@/components/AppHeader';
import { ApplicationTypeBadge } from '@/components/ApplicationTypeBadge';
import { Spinner } from '@/components/Spinner';
import { useApplications } from '@/hooks/useApplications';
import { useContacts } from '@/hooks/useContacts';
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from '@/hooks/useTasks';
import { formatDate, todayStr } from '@/lib/dateUtils';
import type { Contact } from '@/api/contacts.api';
import type { Task } from '@/api/tasks.api';
import type { Application, TaskCategory, TaskPriority, TaskStatus } from '@shared/schemas';

const CATEGORIES: Array<{ value: TaskCategory; label: string }> = [
  { value: 'application', label: 'Application' },
  { value: 'outreach', label: 'Outreach' },
  { value: 'research', label: 'Research' },
  { value: 'interview_prep', label: 'Interview Prep' },
  { value: 'recruiter', label: 'Recruiter' },
  { value: 'other', label: 'Other' },
];

const PRIORITIES: Array<{ value: TaskPriority; label: string; color: string }> = [
  { value: 'high', label: 'High', color: 'var(--accent)' },
  { value: 'medium', label: 'Medium', color: '#A36410' },
  { value: 'low', label: 'Low', color: 'var(--ink-3)' },
];

const STATUSES: Array<{ value: TaskStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'complete', label: 'Done' },
  { value: 'skipped', label: 'Skipped' },
];

type GroupMode = 'company' | 'category' | 'due_date';

const GROUP_MODES: Array<{ value: GroupMode; label: string }> = [
  { value: 'company', label: 'Company' },
  { value: 'category', label: 'Category' },
  { value: 'due_date', label: 'Due Date' },
];

const RECENT_DONE_LIMIT = 5;

const categoryLabel = (category: string) =>
  CATEGORIES.find((item) => item.value === category)?.label ?? category;

const priorityMeta = (priority: TaskPriority) =>
  PRIORITIES.find((item) => item.value === priority) ?? PRIORITIES[1];

function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null;
  const today = new Date(`${todayStr()}T00:00:00`);
  const due = new Date(`${date}T00:00:00`);
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}

function countdownLabel(task: Task): string {
  const days = daysUntil(task.due_date);
  if (days === null) return 'No date';
  if (days < 0) return 'Missed';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `${days} days`;
}

function groupLabel(
  task: Task,
  mode: GroupMode,
  applicationById: Map<string, Application>,
): string {
  if (mode === 'category') return categoryLabel(task.category);
  if (mode === 'due_date') {
    const days = daysUntil(task.due_date);
    if (days === null) return 'No due date';
    if (days < 0) return 'Past due';
    if (days === 0) return 'Due today';
    if (days <= 7) return 'Next 7 days';
    return 'Later';
  }
  return task.application_id ? applicationById.get(task.application_id)?.company ?? 'Unknown company' : 'Unlinked';
}

function groupTasks(
  tasks: Task[],
  mode: GroupMode,
  applicationById: Map<string, Application>,
): Array<[string, Task[]]> {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    const label = groupLabel(task, mode, applicationById);
    groups.set(label, [...(groups.get(label) ?? []), task]);
  }
  return [...groups.entries()];
}

export function getRecentDoneTasks(tasks: Task[], limit = RECENT_DONE_LIMIT): Task[] {
  return [...tasks]
    .sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at))
    .slice(0, limit);
}

interface TaskRowProps {
  onDelete: (task: Task) => void;
  task: Task;
  application?: Application;
  contact?: Contact;
  isUpdating: boolean;
  onComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
}

function TaskRow({ task, application, contact, isUpdating, onComplete, onEdit, onDelete }: TaskRowProps) {
  const priority = priorityMeta(task.priority);
  const days = daysUntil(task.due_date);
  const isPastDue = task.status === 'open' && days !== null && days < 0;

  return (
    <div className="grid grid-cols-[32px_minmax(220px,1.4fr)_130px_minmax(160px,1fr)_110px_110px] items-center gap-3 border-b px-3 py-3 last:border-b-0" style={{ borderColor: 'var(--line)' }}>
      <button
        type="button"
        aria-label="Mark complete"
        disabled={task.status !== 'open' || isUpdating}
        onClick={() => onComplete(task)}
        className="flex h-6 w-6 items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        style={{ borderColor: task.status === 'complete' ? 'var(--sage)' : 'var(--line)', background: task.status === 'complete' ? 'var(--sage)' : 'white' }}
      >
        {task.status === 'complete' && <Check size={14} color="white" />}
      </button>

      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: priority.color }} />
          <p className="truncate text-sm font-semibold" style={{ color: 'var(--ink)' }}>{task.title}</p>
          <button type="button" className="btn-outline shrink-0 p-1.5" aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>
            <Pencil size={14} />
          </button>
          <button type="button" className="btn-ghost shrink-0 p-1.5 text-red-600" aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}>
            <Trash2 size={14} />
          </button>
        </div>
        <p className="mt-1 truncate text-xs" style={{ color: 'var(--ink-3)' }}>
          {contact ? `${contact.first_name} ${contact.last_name}` : task.is_auto_generated ? 'Auto-generated' : 'Manual'}
        </p>
      </div>

      <span className="w-fit rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: 'var(--soft)', color: 'var(--ink-2)' }}>
        {categoryLabel(task.category)}
      </span>

      <div className="min-w-0">
        <p className="truncate text-sm font-medium" style={{ color: 'var(--ink-2)' }}>
          {application?.company ?? 'Unlinked'}
        </p>
        {application?.application_type && (
          <div className="mt-1">
            <ApplicationTypeBadge type={application.application_type} />
          </div>
        )}
      </div>

      <span className="text-sm" style={{ color: 'var(--ink-2)' }}>
        {formatDate(task.due_date)}
      </span>

      <span
        className="w-fit rounded px-2 py-1 text-xs font-bold"
        style={{
          background: isPastDue ? '#FEF2F2' : 'var(--soft)',
          color: isPastDue ? '#B91C1C' : 'var(--ink-2)',
        }}
      >
        {countdownLabel(task)}
      </span>
    </div>
  );
}

interface TaskSectionProps {
  onDelete: (task: Task) => void;
  title: string;
  tasks: Task[];
  groupMode: GroupMode;
  applicationById: Map<string, Application>;
  contactById: Map<string, Contact>;
  updatingId: string | null;
  onComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
}

function TaskSection({
  title,
  tasks,
  groupMode,
  applicationById,
  contactById,
  updatingId,
  onComplete,
  onEdit,
  onDelete,
}: TaskSectionProps) {
  return (
    <section className="rounded-lg border bg-white" style={{ borderColor: 'var(--line)' }}>
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--line)' }}>
        <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>{title}</h2>
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-3)' }}>{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm" style={{ color: 'var(--ink-3)' }}>No tasks in this section.</p>
      ) : (
        groupTasks(tasks, groupMode, applicationById).map(([group, groupTasksList]) => (
          <div key={group}>
            <div className="bg-[var(--soft)] px-3 py-2 text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--ink-3)' }}>
              {group}
            </div>
            {groupTasksList.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                application={task.application_id ? applicationById.get(task.application_id) : undefined}
                contact={task.contact_id ? contactById.get(task.contact_id) : undefined}
                isUpdating={updatingId === task.id}
                onComplete={onComplete}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        ))
      )}
    </section>
  );
}

interface TaskModalProps {
  task: Task | null;
  isLoading: boolean;
  applications: Application[];
  contacts: Contact[];
  onClose: () => void;
  onSubmit: (input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    due_date: string | null;
    application_id: string | null;
    contact_id: string | null;
    notes: string | null;
  }) => void;
}

function TaskModal({ task, isLoading, applications, contacts, onClose, onSubmit }: TaskModalProps) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [category, setCategory] = useState<TaskCategory>(task?.category ?? 'application');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(task?.due_date ?? '');
  const [applicationId, setApplicationId] = useState(task?.application_id ?? '');
  const [contactId, setContactId] = useState(task?.contact_id ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      title: title.trim(),
      category,
      priority,
      due_date: dueDate || null,
      application_id: applicationId || null,
      contact_id: contactId || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" />
        <Dialog.Content className="app-modal-content">
          <Dialog.Description className="sr-only">Set the task details, priority, due date, and notes.</Dialog.Description>
          <div className="flex items-center justify-between border-b px-6 py-4" style={{ background: 'var(--soft)', borderColor: 'var(--line)' }}>
            <Dialog.Title className="text-base font-bold" style={{ color: 'var(--ink)' }}>{task ? 'Edit Task' : 'Add Task'}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-black/10">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="field-label">Title</span>
                <input className="field-input" value={title} onChange={(event) => setTitle(event.target.value)} disabled={!!task} required />
              </label>

              <label>
                <span className="field-label">Category</span>
                <select className="field-select" value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)} disabled={!!task}>
                  {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>

              <label>
                <span className="field-label">Priority</span>
                <select className="field-select" value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}>
                  {PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>

              <label>
                <span className="field-label">Due Date</span>
                <input type="date" className="field-input" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </label>

              <label>
                <span className="field-label">Application</span>
                <select className="field-select" value={applicationId} onChange={(event) => setApplicationId(event.target.value)} disabled={!!task}>
                  <option value="">Unlinked</option>
                  {applications.map((application) => (
                    <option key={application.id} value={application.id}>{application.company} - {application.title}</option>
                  ))}
                </select>
              </label>

              <label>
                <span className="field-label">Contact</span>
                <select className="field-select" value={contactId} onChange={(event) => setContactId(event.target.value)} disabled={!!task}>
                  <option value="">Unlinked</option>
                  {contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>{contact.first_name} {contact.last_name}</option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-2">
                <span className="field-label">Notes</span>
                <textarea className="field-textarea min-h-24" value={notes} onChange={(event) => setNotes(event.target.value)} />
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-4" style={{ borderColor: 'var(--line)' }}>
              <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={isLoading}>
                {isLoading ? 'Saving...' : task ? 'Save Changes' : 'Add Task'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const EMPTY_APPLICATIONS: Application[] = [];

export function ActionItemsPage() {
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [groupMode, setGroupMode] = useState<GroupMode>('company');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showRecentDone, setShowRecentDone] = useState(false);

  const taskParams = useMemo(() => ({
    ...(category && { category }),
    ...(priority && { priority }),
    ...(status && { status }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo && { date_to: dateTo }),
  }), [category, priority, status, dateFrom, dateTo]);

  const { data: tasks = [], isLoading, error } = useTasks(taskParams);
  const { data: applicationsData } = useApplications({ limit: 100 });
  const { data: contacts = [] } = useContacts();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const applications = applicationsData?.data ?? EMPTY_APPLICATIONS;

  const applicationById = useMemo(
    () => new Map(applications.map((application) => [application.id, application])),
    [applications],
  );
  const contactById = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact])),
    [contacts],
  );

  const openTasks = tasks.filter((task) => task.status === 'open');
  const doneTasks = tasks.filter((task) => task.status === 'complete' || task.status === 'skipped');
  const recentDoneTasks = showRecentDone ? getRecentDoneTasks(doneTasks) : [];

  async function handleComplete(task: Task) {
    setUpdatingId(task.id);
    try {
      await updateTask.mutateAsync({ id: task.id, data: { status: 'complete' } });
      toast.success('Task completed');
    } catch {
      toast.error('Could not update task');
    } finally {
      setUpdatingId(null);
    }
  }

  function closeTaskModal() {
    setEditingTask(null);
    setIsModalOpen(false);
  }

  async function handleSaveTask(input: Parameters<TaskModalProps['onSubmit']>[0]) {
    try {
      if (editingTask) {
        const { priority, due_date, notes } = input;
        await updateTask.mutateAsync({ id: editingTask.id, data: { priority, due_date, notes } });
        toast.success('Task updated');
      } else {
        await createTask.mutateAsync({ ...input, status: 'open' });
        toast.success('Task added');
      }
      closeTaskModal();
    } catch {
      toast.error(editingTask ? 'Could not update task' : 'Could not add task');
    }
  }

  async function handleDeleteTask() {
    if (!taskToDelete || deleteTask.isPending) return;
    try {
      await deleteTask.mutateAsync(taskToDelete.id);
      setTaskToDelete(null);
      toast.success('Task deleted');
    } catch {
      toast.error('Could not delete task');
    }
  }

  function clearDateFilters() {
    setDateFrom('');
    setDateTo('');
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden" style={{ background: 'var(--bg)' }}>
      <AppHeader />
      <main className="mobile-safe-bottom flex-1 overflow-x-hidden overflow-y-auto p-3 md:p-4 md:pb-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>Action Items</h1>
              <p className="text-sm" style={{ color: 'var(--ink-3)' }}>Follow-ups, research, and application tasks.</p>
            </div>
            <button type="button" className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm" onClick={() => setIsModalOpen(true)}>
              <Plus size={16} />
              Add Task
            </button>
          </div>

          <div className="mobile-filter-scroll rounded-lg border bg-white p-3 md:flex md:flex-wrap md:items-center md:overflow-visible md:pb-3" style={{ borderColor: 'var(--line)' }}>
            <select className="field-select w-auto min-w-36 text-sm" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All Categories</option>
              {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <select className="field-select w-auto min-w-32 text-sm" value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value="">All Priorities</option>
              {PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <select className="field-select w-auto min-w-28 text-sm" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All Statuses</option>
              {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <input type="date" className="field-input w-auto text-sm" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
            <span className="text-sm" style={{ color: 'var(--ink-4)' }}>to</span>
            <input type="date" className="field-input w-auto text-sm" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
            {(dateFrom || dateTo) && (
              <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={clearDateFilters}>Clear dates</button>
            )}
            <div className="ml-auto flex items-center gap-1 rounded-lg border bg-white p-1" style={{ borderColor: 'var(--line)' }}>
              {GROUP_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className="rounded px-3 py-1.5 text-xs font-semibold"
                  style={{
                    background: groupMode === mode.value ? 'var(--accent-soft)' : 'transparent',
                    color: groupMode === mode.value ? 'var(--accent-dark)' : 'var(--ink-3)',
                  }}
                  onClick={() => setGroupMode(mode.value)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border p-3 text-sm" style={{ background: '#FEF2F2', color: '#B91C1C', borderColor: '#FECACA' }}>
              Failed to load action items.
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center py-16"><Spinner size="lg" /></div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-white px-6 py-16 text-center" style={{ borderColor: 'var(--line)' }}>
              <ClipboardList size={30} strokeWidth={1.5} style={{ color: 'var(--ink-3)' }} />
              <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>No action items</h2>
              <p className="max-w-sm text-sm" style={{ color: 'var(--ink-3)' }}>Tasks created by application activity or added manually will appear here.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4 overflow-x-auto">
              <TaskSection
                title="Open"
                tasks={openTasks}
                groupMode={groupMode}
                applicationById={applicationById}
                contactById={contactById}
                updatingId={updatingId}
                onComplete={handleComplete}
                onEdit={setEditingTask}
                onDelete={setTaskToDelete}
              />
              {doneTasks.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="btn-outline px-3 py-1.5 text-sm"
                    onClick={() => setShowRecentDone((current) => !current)}
                  >
                    {showRecentDone ? 'Hide done' : `Show ${Math.min(doneTasks.length, RECENT_DONE_LIMIT)} recent done`}
                  </button>
                </div>
              )}
              {showRecentDone && (
                <TaskSection
                  title="Recent done"
                  tasks={recentDoneTasks}
                  groupMode={groupMode}
                  applicationById={applicationById}
                  contactById={contactById}
                  updatingId={updatingId}
                  onComplete={handleComplete}
                  onEdit={setEditingTask}
                  onDelete={setTaskToDelete}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {(isModalOpen || editingTask) && (
        <TaskModal
          task={editingTask}
          isLoading={editingTask ? updateTask.isPending : createTask.isPending}
          applications={applications}
          contacts={contacts}
          onClose={closeTaskModal}
          onSubmit={handleSaveTask}
        />
      )}
      <AlertDialog.Root open={taskToDelete !== null} onOpenChange={(open) => {
        if (!open && !deleteTask.isPending) setTaskToDelete(null);
      }}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
          <AlertDialog.Content className="app-confirm-content">
            <AlertDialog.Title className="text-lg font-bold">Delete task?</AlertDialog.Title>
            <AlertDialog.Description className="mt-2 break-words text-sm">
              Permanently delete “{taskToDelete?.title}”?
            </AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-3">
              <AlertDialog.Cancel asChild>
                <button type="button" className="btn-outline px-4 py-2 text-sm" disabled={deleteTask.isPending}>Cancel</button>
              </AlertDialog.Cancel>
              <button type="button" className="btn-outline px-4 py-2 text-sm text-red-600" disabled={deleteTask.isPending} onClick={handleDeleteTask}>
                {deleteTask.isPending ? 'Deleting...' : 'Delete Task'}
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
