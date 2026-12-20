import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  StickyNote,
  ListTodo,
  CalendarDays,
  RefreshCw,
  CheckCircle2,
  Circle,
  Clock3,
  Cloud,
  Sparkles,
  ArrowUpRight,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  LogOut,
  UserRound
} from "lucide-react";

import { authApi, notesApi, todosApi } from "./services/api";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signOut
} from "firebase/auth";

import { firebaseAuth } from "./firebase";
import "./App.css";
import "./auth.css";
import "./dark-mode.css";
import "./analytics.css";
import "./calendar.css";

function formatDate(value) {
  if (!value) return "No date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getDateKey(value) {
  if (!value) return "";

  if (typeof value === "string") {
    const dateOnlyMatch = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (dateOnlyMatch) return dateOnlyMatch[1];
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(value) {
  if (!value) return new Date(NaN);
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatCalendarDate(value, options = {}) {
  const date = dateFromKey(value);
  if (Number.isNaN(date.getTime())) return "Choose a date";
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...options
  });
}

function readStoredUser() {
  try {
    const storedUser = localStorage.getItem("cloudnotes-user");
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    return null;
  }
}

function AuthScreen({
  mode,
  setMode,
  provider,
  setProvider,
  name,
  setName,
  email,
  setEmail,
  password,
  setPassword,
  busy,
  error,
  onSubmit,
  isDarkMode,
  onToggleTheme
}) {
  const isRegister = mode === "register";

  return (
    <main className="auth-screen">
      <button
        type="button"
        className="auth-theme-toggle"
        onClick={onToggleTheme}
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
        <span>{isDarkMode ? "Light mode" : "Dark mode"}</span>
      </button>

      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-icon"><Cloud size={27} /></div>
          <div>
            <h1>CloudNotes</h1>
            <span>PLAN YOUR DAY</span>
          </div>
        </div>

        <div className="auth-intro">
          <span className="auth-eyebrow">YOUR PERSONAL WORKSPACE</span>
          <h2>
            {provider === "firebase"
              ? isRegister
                ? "Create your Firebase account"
                : "Sign in with Firebase"
              : isRegister
                ? "Create your account"
                : "Welcome back"}
          </h2>
          <p>
            {provider === "firebase"
              ? "Use Firebase Authentication to securely access your CloudNotes workspace."
              : isRegister
                ? "Create an account to keep your notes and tasks private."
                : "Sign in to continue to your notes, tasks and calendar."}
          </p>
        </div>

        <p className="auth-switch">
          Authentication method:
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setProvider("cloudnotes");
              setMode("login");
            }}
          >
            CloudNotes
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setProvider("firebase");
              setMode("login");
            }}
          >
            Firebase
          </button>
        </p>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <form className="auth-form" onSubmit={onSubmit}>
          {isRegister && (
            <label>
              Full name
              <input
                type="text"
                autoComplete="name"
                maxLength={80}
                placeholder="Enter your name"
                value={name}
                onChange={event => setName(event.target.value)}
                required
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              minLength={isRegister ? 8 : undefined}
              maxLength={72}
              placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
            />
          </label>

          {isRegister && (
            <p className="auth-hint">
              {provider === "firebase"
                ? "Use at least 8 characters. You must verify your email before signing in."
                : "Use at least 8 characters. Passwords are stored as secure hashes."}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy
              ? "Please wait..."
              : provider === "firebase"
                ? isRegister ? "Create Firebase account" : "Sign in with Firebase"
                : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to CloudNotes?"}
          <button
            type="button"
            onClick={() => setMode(isRegister ? "login" : "register")}
          >
            {isRegister ? "Sign in" : "Create account"}
          </button>
        </p>

        <p className="auth-footer">Your notes and tasks are private to your account.</p>
      </section>
    </main>
  );
}

function App() {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("cloudnotes-token") || "");
  const [authUser, setAuthUser] = useState(readStoredUser);
  const [authMode, setAuthMode] = useState("login");
  const [authProvider, setAuthProvider] = useState("cloudnotes");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [activePage, setActivePage] = useState("Overview");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() =>
    getDateKey(new Date())
  );
  const [todoSort, setTodoSort] = useState("DEFAULT");

  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      return localStorage.getItem("cloudnotes-theme") === "dark";
    } catch {
      return false;
    }
  });

  const [notes, setNotes] = useState([]);
  const [todos, setTodos] = useState([]);

  // Search and filter state
  const [noteSearch, setNoteSearch] = useState("");
  const [todoSearch, setTodoSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("cloudnotes-token")));
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);

  const [showTodoForm, setShowTodoForm] = useState(false);
  const [editingTodoId, setEditingTodoId] = useState(null);

  const [noteForm, setNoteForm] = useState({
    title: "",
    content: ""
  });

  const [todoForm, setTodoForm] = useState({
    title: "",
    description: "",
    completed: false,
    priority: "MEDIUM",
    dueDate: ""
  });

  const fetchWorkspace = useCallback(async () => {
    const [notesResponse, todosResponse] = await Promise.all([
      notesApi.getAll(),
      todosApi.getAll()
    ]);

    return {
      notes: Array.isArray(notesResponse.data) ? notesResponse.data : [],
      todos: Array.isArray(todosResponse.data) ? todosResponse.data : []
    };
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const workspace = await fetchWorkspace();
      setNotes(workspace.notes);
      setTodos(workspace.todos);
    } catch (err) {
      if (err.response?.status === 401) {
        return;
      }

      console.error("Workspace loading error:", err);
      setError(
        "Unable to connect to the backend. Make sure Spring Boot is running on port 8080."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchWorkspace]);

  useEffect(() => {
    if (!authToken) {
      return;
    }

    let isActive = true;

    const initializeWorkspace = async () => {
      try {
        const workspace = await fetchWorkspace();

        if (!isActive) {
          return;
        }

        setNotes(workspace.notes);
        setTodos(workspace.todos);
        setError("");
      } catch (err) {
        if (!isActive || err.response?.status === 401) {
          return;
        }

        console.error("Workspace loading error:", err);
        setError(
          "Unable to connect to the backend. Make sure Spring Boot is running on port 8080."
        );
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void initializeWorkspace();

    return () => {
      isActive = false;
    };
  }, [authToken, fetchWorkspace]);

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem("cloudnotes-token");
      localStorage.removeItem("cloudnotes-user");
      setAuthToken("");
      setAuthUser(null);
      setNotes([]);
      setTodos([]);
      setLoading(false);
      setAuthError("Your session has expired. Please sign in again.");
    };

    window.addEventListener("cloudnotes:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("cloudnotes:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    const theme = isDarkMode ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);

    try {
      localStorage.setItem("cloudnotes-theme", theme);
    } catch (err) {
      console.error("Unable to save theme preference:", err);
    }
  }, [isDarkMode]);

  const completedTodos = todos.filter(
    todo => todo.completed
  ).length;

  const pendingTodos = todos.length - completedTodos;
  const todayKey = getDateKey(new Date());
  const nextWeekDate = new Date();
  nextWeekDate.setDate(nextWeekDate.getDate() + 7);
  const nextWeekKey = getDateKey(nextWeekDate);

  const overdueTodos = todos
    .filter(todo => {
      const dueKey = getDateKey(todo.dueDate);
      return !todo.completed && dueKey && dueKey < todayKey;
    })
    .sort((a, b) => getDateKey(a.dueDate).localeCompare(getDateKey(b.dueDate)));

  const dueTodayTodos = todos.filter(
    todo => getDateKey(todo.dueDate) === todayKey
  );

  const upcomingTodos = todos
    .filter(todo => {
      const dueKey = getDateKey(todo.dueDate);
      return !todo.completed && dueKey > todayKey && dueKey <= nextWeekKey;
    })
    .sort((a, b) => getDateKey(a.dueDate).localeCompare(getDateKey(b.dueDate)));

  const todosByDueDate = todos.reduce((groups, todo) => {
    const dueKey = getDateKey(todo.dueDate);
    if (!dueKey) return groups;
    if (!groups[dueKey]) groups[dueKey] = [];
    groups[dueKey].push(todo);
    return groups;
  }, {});

  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();
  const calendarMonthLabel = calendarMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric"
  });
  const calendarFirstDayOffset =
    (new Date(calendarYear, calendarMonthIndex, 1).getDay() + 6) % 7;
  const calendarDaysInMonth =
    new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const calendarCellCount =
    Math.ceil((calendarFirstDayOffset + calendarDaysInMonth) / 7) * 7;
  const calendarCells = Array.from({ length: calendarCellCount }, (_, index) => {
    const day = index - calendarFirstDayOffset + 1;
    if (day < 1 || day > calendarDaysInMonth) return null;
    const month = String(calendarMonthIndex + 1).padStart(2, "0");
    const dayText = String(day).padStart(2, "0");
    return { day, dateKey: `${calendarYear}-${month}-${dayText}` };
  });
  const selectedDayTodos = todosByDueDate[selectedCalendarDate] || [];

  const completionRate = todos.length
    ? Math.round((completedTodos / todos.length) * 100)
    : 0;

  const pendingRate = todos.length ? 100 - completionRate : 0;

  const priorityCounts = {
    HIGH: todos.filter(todo => (todo.priority || "MEDIUM").toUpperCase() === "HIGH").length,
    MEDIUM: todos.filter(todo => (todo.priority || "MEDIUM").toUpperCase() === "MEDIUM").length,
    LOW: todos.filter(todo => (todo.priority || "MEDIUM").toUpperCase() === "LOW").length
  };

  // Filter the existing data in the browser. No extra API requests are made.
  const filteredNotes = notes.filter(note => {
    const searchText = `${note.title || ""} ${note.content || ""}`
      .toLowerCase();

    return searchText.includes(noteSearch.trim().toLowerCase());
  });

  const filteredTodos = todos.filter(todo => {
    const searchText = `${todo.title || ""} ${todo.description || ""}`
      .toLowerCase();

    const matchesSearch = searchText.includes(
      todoSearch.trim().toLowerCase()
    );

    const matchesPriority =
      priorityFilter === "ALL" ||
      (todo.priority || "MEDIUM").toUpperCase() === priorityFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "COMPLETED"
        ? Boolean(todo.completed)
        : !todo.completed);

    return matchesSearch && matchesPriority && matchesStatus;
  });

  const sortedFilteredTodos = [...filteredTodos].sort((a, b) => {
    if (todoSort === "DEFAULT") return 0;

    const aDate = getDateKey(a.dueDate);
    const bDate = getDateKey(b.dueDate);
    if (!aDate && !bDate) return 0;
    if (!aDate) return 1;
    if (!bDate) return -1;

    return todoSort === "DUE_DESC"
      ? bDate.localeCompare(aDate)
      : aDate.localeCompare(bDate);
  });

  const moveCalendarMonth = offset => {
    const nextMonth = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth() + offset,
      1
    );
    setCalendarMonth(nextMonth);
    setSelectedCalendarDate(getDateKey(nextMonth));
  };

  const goToToday = () => {
    const today = new Date();
    setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedCalendarDate(todayKey);
  };

  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Notes", icon: StickyNote },
    { name: "To-Do", icon: ListTodo },
    { name: "Calendar", icon: CalendarDays }
  ];

  const handleAuthSubmit = async event => {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);

    try {
      const payload = authMode === "register"
        ? { name: authName.trim(), email: authEmail.trim(), password: authPassword }
        : { email: authEmail.trim(), password: authPassword };

      const response = authMode === "register"
        ? await authApi.register(payload)
        : await authApi.login(payload);

      const { accessToken, user } = response.data;
      if (!accessToken || !user) {
        throw new Error("The server returned an incomplete sign-in response.");
      }

      localStorage.setItem("cloudnotes-token", accessToken);
      localStorage.setItem("cloudnotes-user", JSON.stringify(user));
      setLoading(true);
      setError("");
      setAuthToken(accessToken);
      setAuthUser(user);
      setAuthPassword("");
      setAuthError("");
      setActivePage("Overview");
    } catch (err) {
      const message = err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        "Unable to sign in. Please try again.";
      setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFirebaseAuth = async event => {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);

    try {
      if (authMode === "register") {
        const credential = await createUserWithEmailAndPassword(
          firebaseAuth,
          authEmail.trim(),
          authPassword
        );

        if (authName.trim()) {
          await updateProfile(credential.user, {
            displayName: authName.trim()
          });
        }

        await sendEmailVerification(credential.user);
        await signOut(firebaseAuth);

        setAuthMode("login");
        setAuthPassword("");
        setAuthError(
          "Verification email sent. Verify your email, then sign in with Firebase."
        );

        return;
      }

      const credential = await signInWithEmailAndPassword(
        firebaseAuth,
        authEmail.trim(),
        authPassword
      );

      const firebaseUser = credential.user;

      if (!firebaseUser.emailVerified) {
        await sendEmailVerification(firebaseUser);
        await signOut(firebaseAuth);

        setAuthPassword("");
        setAuthError(
          "Your email is not verified yet. We sent another verification email. Verify it before signing in."
        );

        return;
      }

      const idToken = await firebaseUser.getIdToken(true);
      const response = await authApi.firebaseLogin(idToken);

      const { accessToken, user } = response.data;

      if (!accessToken || !user) {
        throw new Error(
          "The backend returned an incomplete Firebase sign-in response."
        );
      }

      localStorage.setItem("cloudnotes-token", accessToken);
      localStorage.setItem("cloudnotes-user", JSON.stringify(user));

      setLoading(true);
      setError("");
      setAuthToken(accessToken);
      setAuthUser(user);
      setAuthPassword("");
      setAuthError("");
      setActivePage("Overview");

      void signOut(firebaseAuth).catch(error => {
        console.error("Firebase sign-out cleanup failed:", error);
      });

    } catch (err) {
      const firebaseMessages = {
        "auth/email-already-in-use":
          "This email already has a Firebase account. Please sign in instead.",
        "auth/invalid-email":
          "Please enter a valid email address.",
        "auth/weak-password":
          "Please use a stronger password with at least 8 characters.",
        "auth/invalid-credential":
          "Invalid email or password. Please check your details.",
        "auth/user-not-found":
          "No Firebase account was found for this email.",
        "auth/wrong-password":
          "Incorrect password. Please try again.",
        "auth/too-many-requests":
          "Too many attempts. Please wait before trying again.",
        "auth/network-request-failed":
          "Network error. Check your internet connection."
      };

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        firebaseMessages[err.code] ||
        err.message ||
        "Firebase authentication failed. Please try again.";

      setAuthError(message);

      void signOut(firebaseAuth).catch(() => {});
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    void signOut(firebaseAuth).catch(error => {
      console.error("Firebase logout error:", error);
    });
    localStorage.removeItem("cloudnotes-token");
    localStorage.removeItem("cloudnotes-user");
    setAuthToken("");
    setAuthUser(null);
    setNotes([]);
    setTodos([]);
    setActivePage("Overview");
    setError("");
    setSuccess("");
    setAuthError("");
    setAuthPassword("");
    setLoading(false);
  };

  // NOTES MANAGEMENT

  const openCreateNote = () => {
    setActivePage("Notes");
    setNoteForm({ title: "", content: "" });
    setEditingNoteId(null);
    setShowNoteForm(true);
    setError("");
    setSuccess("");
  };

  const openEditNote = note => {
    setNoteForm({
      title: note.title || "",
      content: note.content || ""
    });

    setEditingNoteId(note.id);
    setShowNoteForm(true);
    setError("");
    setSuccess("");
  };

  const closeNoteForm = () => {
    setShowNoteForm(false);
    setEditingNoteId(null);
    setNoteForm({ title: "", content: "" });
  };

  const handleNoteSubmit = async event => {
    event.preventDefault();

    if (!noteForm.title.trim()) {
      setError("Please enter a note title.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      title: noteForm.title.trim(),
      content: noteForm.content.trim()
    };

    try {
      if (editingNoteId !== null) {
        await notesApi.update(editingNoteId, payload);
        setSuccess("Note updated successfully.");
      } else {
        await notesApi.create(payload);
        setSuccess("Note created successfully.");
      }

      closeNoteForm();
      await loadWorkspace();
    } catch (err) {
      console.error(err);
      setError("Unable to save the note. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async id => {
    if (!window.confirm("Are you sure you want to delete this note?")) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await notesApi.delete(id);
      setSuccess("Note deleted successfully.");
      await loadWorkspace();
    } catch (err) {
      console.error(err);
      setError("Unable to delete the note.");
    }
  };

  // TODO MANAGEMENT

  const openCreateTodo = () => {
    setActivePage("To-Do");

    setTodoForm({
      title: "",
      description: "",
      completed: false,
      priority: "MEDIUM",
      dueDate: ""
    });

    setEditingTodoId(null);
    setShowTodoForm(true);
    setError("");
    setSuccess("");
  };

  const openEditTodo = todo => {
    setActivePage("To-Do");
    setTodoForm({
      title: todo.title || "",
      description: todo.description || "",
      completed: Boolean(todo.completed),
      priority: todo.priority || "MEDIUM",
      dueDate: todo.dueDate || ""
    });

    setEditingTodoId(todo.id);
    setShowTodoForm(true);
    setError("");
    setSuccess("");
  };

  const closeTodoForm = () => {
    setShowTodoForm(false);
    setEditingTodoId(null);

    setTodoForm({
      title: "",
      description: "",
      completed: false,
      priority: "MEDIUM",
      dueDate: ""
    });
  };

  const handleTodoSubmit = async event => {
    event.preventDefault();

    if (!todoForm.title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      title: todoForm.title.trim(),
      description: todoForm.description.trim(),
      completed: todoForm.completed,
      priority: todoForm.priority,
      dueDate: todoForm.dueDate || null
    };

    try {
      if (editingTodoId !== null) {
        await todosApi.update(editingTodoId, payload);
        setSuccess("Task updated successfully.");
      } else {
        await todosApi.create(payload);
        setSuccess("Task created successfully.");
      }

      closeTodoForm();
      await loadWorkspace();
    } catch (err) {
      console.error(err);
      setError("Unable to save the task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTodo = async todo => {
    setError("");
    setSuccess("");

    try {
      await todosApi.updateCompletion(todo.id, !todo.completed);

      setSuccess(
        todo.completed
          ? "Task marked as pending."
          : "Task marked as completed."
      );

      await loadWorkspace();
    } catch (err) {
      console.error(err);
      setError("Unable to update task status.");
    }
  };

  const handleDeleteTodo = async id => {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await todosApi.delete(id);
      setSuccess("Task deleted successfully.");
      await loadWorkspace();
    } catch (err) {
      console.error(err);
      setError("Unable to delete the task.");
    }
  };

  // NOTE DISPLAY

  const renderNotes = (limit = notes.length, sourceNotes = notes) => {
    if (sourceNotes.length === 0) {
      if (notes.length === 0) {
        return (
          <div className="empty-state">
            <StickyNote size={28} />
            <p>No notes yet.</p>
            <span>Your saved thoughts will appear here.</span>

            <button className="primary-button" onClick={openCreateNote}>
              <Plus size={16} /> Create your first note
            </button>
          </div>
        );
      }

      return (
        <div className="empty-state">
          <Search size={28} />
          <p>No matching notes found.</p>
          <span>Try a different search term.</span>
        </div>
      );
    }

    return sourceNotes.slice(0, limit).map(note => (
      <article className="data-card" key={note.id}>
        <div className="data-card-icon">
          <StickyNote size={19} />
        </div>

        <div className="data-card-content">
          <h3>{note.title}</h3>
          <p>{note.content || "No additional content"}</p>
          <span>{formatDate(note.createdAt)}</span>
        </div>

        <div className="note-actions">
          <button
            type="button"
            className="icon-action"
            title="Edit note"
            onClick={() => openEditNote(note)}
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            className="icon-action delete-action"
            title="Delete note"
            onClick={() => handleDeleteNote(note.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </article>
    ));
  };

  // TODO DISPLAY

  const renderTodos = (limit = todos.length, sourceTodos = todos) => {
    if (sourceTodos.length === 0) {
      if (todos.length === 0) {
        return (
          <div className="empty-state">
            <ListTodo size={28} />
            <p>No tasks yet.</p>
            <span>Your tasks will appear here.</span>

            <button className="primary-button" onClick={openCreateTodo}>
              <Plus size={16} /> Create your first task
            </button>
          </div>
        );
      }

      return (
        <div className="empty-state">
          <Search size={28} />
          <p>No matching tasks found.</p>
          <span>Try changing your search or filters.</span>
        </div>
      );
    }

    return sourceTodos.slice(0, limit).map(todo => {
      const dueKey = getDateKey(todo.dueDate);
      const dueLabel = !todo.completed && dueKey
        ? dueKey < todayKey
          ? "Overdue"
          : dueKey === todayKey
            ? "Due today"
            : ""
        : "";

      return (
      <article
        className={`data-card ${todo.completed ? "completed-task" : ""}`}
        key={todo.id}
      >
        <button
          type="button"
          className="completion-button"
          title={todo.completed ? "Mark as pending" : "Mark as completed"}
          onClick={() => handleToggleTodo(todo)}
        >
          {todo.completed ? (
            <CheckCircle2 size={22} />
          ) : (
            <Circle size={22} />
          )}
        </button>

        <div className="data-card-content">
          <h3>{todo.title}</h3>
          <p>{todo.description || "No description"}</p>

          <div className="task-meta">
            <span
              className={`priority ${(todo.priority || "MEDIUM").toLowerCase()}`}
            >
              {todo.priority || "MEDIUM"}
            </span>

            <span>
              {todo.completed ? "Completed" : "Pending"}
            </span>

            <span className="due-date-meta">
              Due: {formatDate(todo.dueDate)}
              {dueLabel && (
                <strong className={`due-status-pill ${dueLabel === "Overdue" ? "is-overdue" : "is-due-today"}`}>
                  {dueLabel}
                </strong>
              )}
            </span>
          </div>
        </div>

        <div className="note-actions">
          <button
            type="button"
            className="icon-action"
            title="Edit task"
            onClick={() => openEditTodo(todo)}
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            className="icon-action delete-action"
            title="Delete task"
            onClick={() => handleDeleteTodo(todo.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </article>
      );
    });
  };

  // NOTE FORM

  const renderNoteForm = () => (
    <section className="note-form-panel">
      <div className="form-header">
        <div>
          <h2>
            {editingNoteId !== null ? "Edit Note" : "Create New Note"}
          </h2>
          <p>Write down your thoughts and ideas.</p>
        </div>

        <button
          type="button"
          className="icon-action"
          onClick={closeNoteForm}
          title="Close form"
        >
          <X size={19} />
        </button>
      </div>

      <form onSubmit={handleNoteSubmit}>
        <label htmlFor="note-title">Note Title</label>

        <input
          id="note-title"
          type="text"
          placeholder="Enter your note title"
          maxLength={150}
          value={noteForm.title}
          onChange={event =>
            setNoteForm({
              ...noteForm,
              title: event.target.value
            })
          }
          required
        />

        <label htmlFor="note-content">Note Content</label>

        <textarea
          id="note-content"
          rows={6}
          placeholder="Write your thoughts here..."
          value={noteForm.content}
          onChange={event =>
            setNoteForm({
              ...noteForm,
              content: event.target.value
            })
          }
        />

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={closeNoteForm}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="primary-button"
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : editingNoteId !== null
                ? "Update Note"
                : "Save Note"}
          </button>
        </div>
      </form>
    </section>
  );

  // TODO FORM

  const renderTodoForm = () => (
    <section className="note-form-panel">
      <div className="form-header">
        <div>
          <h2>
            {editingTodoId !== null ? "Edit Task" : "Create New Task"}
          </h2>
          <p>Plan your work and stay productive.</p>
        </div>

        <button
          type="button"
          className="icon-action"
          onClick={closeTodoForm}
          title="Close form"
        >
          <X size={19} />
        </button>
      </div>

      <form onSubmit={handleTodoSubmit}>
        <label htmlFor="todo-title">Task Title</label>

        <input
          id="todo-title"
          type="text"
          maxLength={150}
          placeholder="Enter task title"
          value={todoForm.title}
          onChange={event =>
            setTodoForm({
              ...todoForm,
              title: event.target.value
            })
          }
          required
        />

        <label htmlFor="todo-description">Description</label>

        <textarea
          id="todo-description"
          rows={4}
          placeholder="Describe your task..."
          value={todoForm.description}
          onChange={event =>
            setTodoForm({
              ...todoForm,
              description: event.target.value
            })
          }
        />

        <label htmlFor="todo-priority">Priority</label>

        <select
          id="todo-priority"
          value={todoForm.priority}
          onChange={event =>
            setTodoForm({
              ...todoForm,
              priority: event.target.value
            })
          }
        >
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </select>

        <label htmlFor="todo-due-date">Due Date</label>

        <input
          id="todo-due-date"
          type="date"
          value={todoForm.dueDate}
          onChange={event =>
            setTodoForm({
              ...todoForm,
              dueDate: event.target.value
            })
          }
        />

        <label className="todo-checkbox-label">
          <input
            type="checkbox"
            checked={todoForm.completed}
            onChange={event =>
              setTodoForm({
                ...todoForm,
                completed: event.target.checked
              })
            }
          />
          Mark as completed
        </label>

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={closeTodoForm}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="primary-button"
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : editingTodoId !== null
                ? "Update Task"
                : "Save Task"}
          </button>
        </div>
      </form>
    </section>
  );

  // DASHBOARD OVERVIEW

  const renderOverview = () => (
    <>
      <section className="welcome-banner">
        <div>
          <span className="welcome-label">
            <Sparkles size={15} />
            YOUR PRODUCTIVITY SPACE
          </span>

          <h2>Make room for what matters.</h2>

          <p>
            Organize your thoughts, manage your tasks
            and stay focused.
          </p>
        </div>

        <div className="banner-icon">
          <Cloud size={66} strokeWidth={1.3} />
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon purple">
            <StickyNote size={21} />
          </div>
          <span>Total Notes</span>
          <strong>{notes.length}</strong>
          <small>Your saved ideas</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">
            <ListTodo size={21} />
          </div>
          <span>Total Tasks</span>
          <strong>{todos.length}</strong>
          <small>Your task list</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <CheckCircle2 size={21} />
          </div>
          <span>Completed</span>
          <strong>{completedTodos}</strong>
          <small>Tasks finished</small>
        </div>

        <div className="stat-card">
          <div className="stat-icon orange">
            <Clock3 size={21} />
          </div>
          <span>Pending</span>
          <strong>{pendingTodos}</strong>
          <small>Tasks remaining</small>
        </div>
      </section>

      <section className="analytics-grid" aria-label="Task analytics">
        <article className="panel analytics-panel completion-panel">
          <div className="panel-header">
            <div>
              <h2>Task completion</h2>
              <p>Progress across your current tasks</p>
            </div>
            <span className="analytics-tag">LIVE</span>
          </div>

          <div className="completion-overview">
            <div
              className="completion-ring"
              role="img"
              aria-label={`${completionRate}% of tasks completed`}
              style={{ "--completion-value": `${completionRate}%` }}
            >
              <div className="completion-ring-center">
                <strong>{completionRate}%</strong>
                <span>completed</span>
              </div>
            </div>

            <div className="completion-details">
              <div className="analytics-count-row">
                <span><i className="analytics-dot completed-dot" />Completed</span>
                <strong>{completedTodos}</strong>
              </div>
              <div
                className="analytics-track"
                role="progressbar"
                aria-label="Completed tasks"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completionRate}
              >
                <div className="analytics-fill completed-fill" style={{ width: `${completionRate}%` }} />
              </div>

              <div className="analytics-count-row pending-count-row">
                <span><i className="analytics-dot pending-dot" />Pending</span>
                <strong>{pendingTodos}</strong>
              </div>
              <div
                className="analytics-track"
                role="progressbar"
                aria-label="Pending tasks"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pendingRate}
              >
                <div className="analytics-fill pending-fill" style={{ width: `${pendingRate}%` }} />
              </div>

              <p className="analytics-footnote">
                {todos.length === 0
                  ? "Add a task to start tracking your progress."
                  : `${todos.length} total task${todos.length === 1 ? "" : "s"} in your workspace.`}
              </p>
            </div>
          </div>
        </article>

        <article className="panel analytics-panel priority-panel">
          <div className="panel-header">
            <div>
              <h2>Priority breakdown</h2>
              <p>How your tasks are distributed</p>
            </div>
            <span className="analytics-total">{todos.length} tasks</span>
          </div>

          {todos.length === 0 ? (
            <div className="analytics-empty-state">
              <ListTodo size={25} />
              <p>No task priorities to display yet.</p>
            </div>
          ) : (
            <div className="priority-analytics-list">
              <div className="priority-analytics-item">
                <div className="priority-analytics-label">
                  <span><i className="analytics-dot high-dot" />High</span>
                  <strong>{priorityCounts.HIGH}</strong>
                </div>
                <div className="analytics-track">
                  <div
                    className="analytics-fill high-fill"
                    style={{ width: `${(priorityCounts.HIGH / todos.length) * 100}%` }}
                  />
                </div>
              </div>

              <div className="priority-analytics-item">
                <div className="priority-analytics-label">
                  <span><i className="analytics-dot medium-dot" />Medium</span>
                  <strong>{priorityCounts.MEDIUM}</strong>
                </div>
                <div className="analytics-track">
                  <div
                    className="analytics-fill medium-fill"
                    style={{ width: `${(priorityCounts.MEDIUM / todos.length) * 100}%` }}
                  />
                </div>
              </div>

              <div className="priority-analytics-item">
                <div className="priority-analytics-label">
                  <span><i className="analytics-dot low-dot" />Low</span>
                  <strong>{priorityCounts.LOW}</strong>
                </div>
                <div className="analytics-track">
                  <div
                    className="analytics-fill low-fill"
                    style={{ width: `${(priorityCounts.LOW / todos.length) * 100}%` }}
                  />
                </div>
              </div>

              <p className="analytics-footnote">
                Priority totals update automatically when tasks are added, edited or deleted.
              </p>
            </div>
          )}
        </article>
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Recent Notes</h2>
              <p>Your latest saved thoughts</p>
            </div>

            <button
              className="text-button"
              onClick={() => setActivePage("Notes")}
            >
              View all <ArrowUpRight size={16} />
            </button>
          </div>

          {loading ? (
            <p className="loading-text">Loading notes...</p>
          ) : (
            renderNotes(3)
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Your Tasks</h2>
              <p>Stay on top of your work</p>
            </div>

            <button
              className="text-button"
              onClick={() => setActivePage("To-Do")}
            >
              View all <ArrowUpRight size={16} />
            </button>
          </div>

          {loading ? (
            <p className="loading-text">Loading tasks...</p>
          ) : (
            renderTodos(4)
          )}
        </div>
      </section>
    </>
  );

  // CALENDAR AND DEADLINE MANAGEMENT

  const renderCalendar = () => (
    <>
      <section className="deadline-summary-grid" aria-label="Deadline summary">
        <article className="deadline-summary-card overdue-summary-card">
          <div className="deadline-summary-icon"><Clock3 size={20} /></div>
          <div>
            <span>Overdue tasks</span>
            <strong>{overdueTodos.length}</strong>
          </div>
        </article>

        <article className="deadline-summary-card today-summary-card">
          <div className="deadline-summary-icon"><CalendarDays size={20} /></div>
          <div>
            <span>Due today</span>
            <strong>{dueTodayTodos.length}</strong>
          </div>
        </article>

        <article className="deadline-summary-card upcoming-summary-card">
          <div className="deadline-summary-icon"><ArrowUpRight size={20} /></div>
          <div>
            <span>Upcoming Â· 7 days</span>
            <strong>{upcomingTodos.length}</strong>
          </div>
        </article>
      </section>

      <section className="calendar-layout">
        <article className="panel calendar-panel">
          <div className="panel-header calendar-panel-header">
            <div>
              <h2>{calendarMonthLabel}</h2>
              <p>Select a date to see its scheduled tasks</p>
            </div>

            <div className="calendar-month-actions">
              <button
                type="button"
                className="icon-action"
                aria-label="Previous month"
                title="Previous month"
                onClick={() => moveCalendarMonth(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                className="calendar-today-button"
                onClick={goToToday}
              >
                Today
              </button>
              <button
                type="button"
                className="icon-action"
                aria-label="Next month"
                title="Next month"
                onClick={() => moveCalendarMonth(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>

          {loading ? (
            <p className="loading-text">Loading calendar...</p>
          ) : (
            <>
              <div className="calendar-weekdays" aria-hidden="true">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                  <span key={day}>{day}</span>
                ))}
              </div>

              <div className="calendar-days-grid">
                {calendarCells.map((cell, index) => {
                  if (!cell) {
                    return <div className="calendar-day-empty" key={`empty-${index}`} />;
                  }

                  const dayTodos = todosByDueDate[cell.dateKey] || [];
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedCalendarDate;

                  return (
                    <button
                      type="button"
                      key={cell.dateKey}
                      className={`calendar-day-button ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedCalendarDate(cell.dateKey)}
                      aria-label={`${formatCalendarDate(cell.dateKey)}, ${dayTodos.length} tasks due`}
                      aria-pressed={isSelected}
                    >
                      <span className="calendar-day-number">{cell.day}</span>
                      {dayTodos.length > 0 && (
                        <span className="calendar-day-markers" aria-hidden="true">
                          {dayTodos.slice(0, 3).map(todo => {
                            const priority = (todo.priority || 'MEDIUM').toLowerCase();
                            const markerClass = todo.completed
                              ? 'calendar-marker-completed'
                              : `calendar-marker-${priority}`;
                            return <i key={todo.id} className={`calendar-marker ${markerClass}`} />;
                          })}
                          {dayTodos.length > 3 && (
                            <small>+{dayTodos.length - 3}</small>
                          )}
                        </span>
                      )}
                      {isToday && <span className="calendar-today-label">Today</span>}
                    </button>
                  );
                })}
              </div>

              <div className="calendar-legend">
                <span><i className="calendar-marker calendar-marker-high" />High</span>
                <span><i className="calendar-marker calendar-marker-medium" />Medium</span>
                <span><i className="calendar-marker calendar-marker-low" />Low</span>
                <span><i className="calendar-marker calendar-marker-completed" />Completed</span>
              </div>
            </>
          )}
        </article>

        <aside className="panel calendar-agenda-panel">
          <div className="panel-header">
            <div>
              <h2>Daily agenda</h2>
              <p>{formatCalendarDate(selectedCalendarDate)}</p>
            </div>
            <span className="calendar-agenda-count">{selectedDayTodos.length}</span>
          </div>

          {selectedDayTodos.length > 0 ? (
            renderTodos(selectedDayTodos.length, selectedDayTodos)
          ) : (
            <div className="empty-state calendar-empty-state">
              <CalendarDays size={28} />
              <p>No tasks scheduled</p>
              <span>Add a due date to a task to see it on this calendar.</span>
              <button
                type="button"
                className="primary-button"
                onClick={openCreateTodo}
              >
                <Plus size={16} /> Add Task
              </button>
            </div>
          )}
        </aside>
      </section>

      <section className="deadline-lists-grid">
        <article className="panel deadline-list-panel">
          <div className="panel-header">
            <div>
              <h2>Overdue tasks</h2>
              <p>Uncompleted tasks with a past due date</p>
            </div>
            <span className="deadline-list-count overdue-count">{overdueTodos.length}</span>
          </div>
          {overdueTodos.length > 0 ? (
            renderTodos(overdueTodos.length, overdueTodos)
          ) : (
            <div className="deadline-empty-message">
              <CheckCircle2 size={18} />
              <span>No overdue tasks. You're up to date.</span>
            </div>
          )}
        </article>

        <article className="panel deadline-list-panel">
          <div className="panel-header">
            <div>
              <h2>Upcoming deadlines</h2>
              <p>Pending tasks due in the next 7 days</p>
            </div>
            <span className="deadline-list-count upcoming-count">{upcomingTodos.length}</span>
          </div>
          {upcomingTodos.length > 0 ? (
            renderTodos(upcomingTodos.length, upcomingTodos)
          ) : (
            <div className="deadline-empty-message">
              <CalendarDays size={18} />
              <span>No upcoming deadlines in the next 7 days.</span>
            </div>
          )}
        </article>
      </section>
    </>
  );

  // Keep all workspace pages behind a valid sign-in state.
  if (!authToken) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={mode => { setAuthMode(mode); setAuthError(""); }}
        provider={authProvider}
        setProvider={provider => {
          setAuthProvider(provider);
          setAuthMode("login");
          setAuthPassword("");
          setAuthError("");
        }}
        name={authName}
        setName={setAuthName}
        email={authEmail}
        setEmail={setAuthEmail}
        password={authPassword}
        setPassword={setAuthPassword}
        busy={authBusy}
        error={authError}
        onSubmit={
          authProvider === "firebase"
            ? handleFirebaseAuth
            : handleAuthSubmit
        }
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode(current => !current)}
      />
    );
  }

  // MAIN APPLICATION

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Cloud size={23} />
          </div>

          <div>
            <h1>CloudNotes</h1>
            <span>PLAN YOUR DAY</span>
          </div>
        </div>

        <div className="sidebar-heading">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(item => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                key={item.name}
                className={
                  activePage === item.name
                    ? "nav-item active"
                    : "nav-item"
                }
                onClick={() => {
                  setActivePage(item.name);
                  setShowNoteForm(false);
                  setShowTodoForm(false);
                  setError("");
                  setSuccess("");
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-date">
            <CalendarDays size={18} />
            <span>{formatDate(new Date())}</span>
          </div>

          <div className="version-label">CloudNotes v1.0</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">
              WORKSPACE / {activePage.toUpperCase()}
            </span>
            <h1>{activePage}</h1>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="theme-toggle-button"
              onClick={() => setIsDarkMode(current => !current)}
              aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
              <span>{isDarkMode ? "Light mode" : "Dark mode"}</span>
            </button>

            <button
              type="button"
              className="refresh-button"
              onClick={loadWorkspace}
              disabled={loading}
              title="Refresh data"
            >
              <RefreshCw
                size={17}
                className={loading ? "spinning" : ""}
              />
              <span>Refresh</span>
            </button>

            <div className="account-chip" title={authUser?.email || "Signed in"}>
              <UserRound size={16} />
              <span>{authUser?.name || "Account"}</span>
            </div>

            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}

        {success && (
          <div className="success-banner">
            <span>{success}</span>
            <button onClick={() => setSuccess("")}>Dismiss</button>
          </div>
        )}

        {activePage === "Overview" && renderOverview()}

        {activePage === "Calendar" && renderCalendar()}

        {activePage === "Notes" && (
          <>
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h2>All Notes</h2>
                  <p>
                    Showing {filteredNotes.length} of {notes.length} notes
                  </p>
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={openCreateNote}
                >
                  <Plus size={17} />
                  Add Note
                </button>
              </div>

              <div className="search-filter-bar">
                <div className="search-input-wrap">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label="Search notes"
                    placeholder="Search notes by title or content..."
                    value={noteSearch}
                    onChange={event => setNoteSearch(event.target.value)}
                  />
                </div>
              </div>

              {loading ? (
                <p className="loading-text">Loading notes...</p>
              ) : (
                renderNotes(filteredNotes.length, filteredNotes)
              )}
            </section>

            {showNoteForm && renderNoteForm()}
          </>
        )}

        {activePage === "To-Do" && (
          <>
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h2>All Tasks</h2>
                  <p>
                    {completedTodos} completed Â· {pendingTodos} pending
                  </p>
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={openCreateTodo}
                >
                  <Plus size={17} />
                  Add Task
                </button>
              </div>

              <div className="search-filter-bar task-filter-bar">
                <div className="search-input-wrap">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label="Search tasks"
                    placeholder="Search tasks by title or description..."
                    value={todoSearch}
                    onChange={event => setTodoSearch(event.target.value)}
                  />
                </div>

                <select
                  aria-label="Filter tasks by priority"
                  value={priorityFilter}
                  onChange={event => setPriorityFilter(event.target.value)}
                >
                  <option value="ALL">All priorities</option>
                  <option value="HIGH">High priority</option>
                  <option value="MEDIUM">Medium priority</option>
                  <option value="LOW">Low priority</option>
                </select>

                <select
                  aria-label="Filter tasks by status"
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value)}
                >
                  <option value="ALL">All tasks</option>
                  <option value="PENDING">Pending</option>
                  <option value="COMPLETED">Completed</option>
                </select>

                <select
                  aria-label="Sort tasks by due date"
                  value={todoSort}
                  onChange={event => setTodoSort(event.target.value)}
                >
                  <option value="DEFAULT">Default order</option>
                  <option value="DUE_ASC">Due date: earliest</option>
                  <option value="DUE_DESC">Due date: latest</option>
                </select>

                <button
                  type="button"
                  className="filter-reset-button"
                  onClick={() => {
                    setTodoSearch("");
                    setPriorityFilter("ALL");
                    setStatusFilter("ALL");
                    setTodoSort("DEFAULT");
                  }}
                >
                  Reset
                </button>
              </div>

              {loading ? (
                <p className="loading-text">Loading tasks...</p>
              ) : (
                renderTodos(sortedFilteredTodos.length, sortedFilteredTodos)
              )}
            </section>

            {showTodoForm && renderTodoForm()}
          </>
        )}
      </main>
    </div>
  );
}

export default App;

