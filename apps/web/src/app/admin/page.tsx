"use client";

import type {
  AdminCreatedTestUserDto,
  AdminOverviewResponse,
  AdminUserSummaryDto,
  RegionCode,
  TrustTier,
  UserRole,
} from "@rlrc/shared-types";
import {
  Activity,
  Ban,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe2,
  LogOut,
  Pencil,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  AdminApiError,
  adminDevBootstrap,
  adminLogin,
  banAdminUser,
  cancelAdminMatch,
  createAdminTestUsers,
  deleteAdminUser,
  fetchAdminOverview,
  fetchAdminUsers,
  toggleAdminMaintenance,
  toggleAdminRegion,
  unbanAdminUser,
  updateAdminUser,
} from "../../lib/adminApi";

const ADMIN_TOKEN_STORAGE_KEY = "rlrc_admin_access_token";
const DESKTOP_PREVIEW_URL = "http://localhost:1420";

export default function AdminOpsPage() {
  const { t } = useTranslation();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);

  // Auth form
  const [identifier, setIdentifier] = useState("admin");
  const [password, setPassword] = useState("AdminPass123!");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live Ops State
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [usersList, setUsersList] = useState<AdminUserSummaryDto[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [opsError, setOpsError] = useState<string | null>(null);
  const [opsNotice, setOpsNotice] = useState<string | null>(null);

  // Dev Test User Generator Form
  const [genCount, setGenCount] = useState(4);
  const [genPrefix, setGenPrefix] = useState("pilot");
  const [genPassword, setGenPassword] = useState("TestPass123!");
  const [genProvider, setGenProvider] = useState<"steam" | "epic" | "both">(
    "steam"
  );
  const [genElo2v2, setGenElo2v2] = useState(1000);
  const [genElo3v3, setGenElo3v3] = useState(1000);
  const [genBusy, setGenBusy] = useState(false);
  const [createdBatch, setCreatedBatch] = useState<AdminCreatedTestUserDto[]>(
    []
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Edit User Modal & Delete Confirmation State
  const [editingUser, setEditingUser] = useState<AdminUserSummaryDto | null>(
    null
  );
  const [editUsername, setEditUsername] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("player");
  const [editTrustTier, setEditTrustTier] = useState<TrustTier>(0);
  const [editElo2v2, setEditElo2v2] = useState(1000);
  const [editElo3v3, setEditElo3v3] = useState(1000);
  const [editNewPassword, setEditNewPassword] = useState("");
  const [editReason, setEditReason] = useState("Ops account adjustment");
  const [editBusy, setEditBusy] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const saved = window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (saved) {
      setAccessToken(saved);
    }
  }, []);

  const loadAll = useCallback(async (token: string, query: string) => {
    setLoadingData(true);
    setOpsError(null);
    try {
      const [ov, usr] = await Promise.all([
        fetchAdminOverview(token),
        fetchAdminUsers(token, query),
      ]);
      setOverview(ov);
      setUsersList(usr.users);
    } catch (err) {
      if (err instanceof AdminApiError) {
        if (err.status === 401 || err.status === 403) {
          window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
          setAccessToken(null);
          setAuthError(err.message);
        } else {
          setOpsError(err.message);
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadAll(accessToken, "");
  }, [accessToken, loadAll]);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await adminLogin(identifier.trim(), password);
      if (res.user.role !== "admin") {
        setAuthError("This account does not have admin role privileges.");
        return;
      }
      window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.accessToken);
      setAdminUsername(res.user.username);
      setAccessToken(res.accessToken);
    } catch (err) {
      if (err instanceof AdminApiError) {
        setAuthError(err.message);
      } else {
        setAuthError("Could not reach API server on localhost:4000");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDevBootstrap = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await adminDevBootstrap();
      window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.accessToken);
      setAdminUsername(res.user.username);
      setAccessToken(res.accessToken);
    } catch (err) {
      if (err instanceof AdminApiError) {
        setAuthError(err.message);
      } else {
        setAuthError("Could not reach API server on localhost:4000");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    setAccessToken(null);
    setOverview(null);
    setUsersList([]);
    setCreatedBatch([]);
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    await loadAll(accessToken, searchQuery);
  };

  const handleGenerateTestUsers = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || genBusy) return;
    setGenBusy(true);
    setOpsError(null);
    setOpsNotice(null);
    try {
      const res = await createAdminTestUsers(accessToken, {
        count: genCount,
        prefix: genPrefix,
        password: genPassword,
        provider: genProvider,
        elo2v2: genElo2v2,
        elo3v3: genElo3v3,
        trustTier: 1,
      });
      setCreatedBatch(res.users);
      setOpsNotice(
        `Created ${res.users.length} test user(s). Ready to sign in immediately.`
      );
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    } finally {
      setGenBusy(false);
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1_500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleQuickBan = async (
    userId: string,
    banType: "queue_cooldown" | "permanent_hwid_ban"
  ) => {
    if (!accessToken) return;
    setOpsError(null);
    try {
      await banAdminUser(accessToken, userId, {
        banType,
        durationMinutes: banType === "queue_cooldown" ? 15 : null,
        reason:
          banType === "queue_cooldown"
            ? "Ops manual 15m queue cooldown"
            : "Ops manual permanent account & HWID ban",
      });
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  const handleQuickUnban = async (userId: string) => {
    if (!accessToken) return;
    setOpsError(null);
    try {
      await unbanAdminUser(
        accessToken,
        userId,
        "Ops manual sanction revocation"
      );
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  const openEditUserModal = (user: AdminUserSummaryDto) => {
    const r2 = user.ratings.find((r) => r.mode === "2v2");
    const r3 = user.ratings.find((r) => r.mode === "3v3");
    setEditingUser(user);
    setEditUsername(user.username);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditTrustTier(user.trustTier);
    setEditElo2v2(r2 ? r2.displayElo : 1000);
    setEditElo3v3(r3 ? r3.displayElo : 1000);
    setEditNewPassword("");
    setEditReason("Ops manual user edit");
    setOpsError(null);
  };

  const handleSaveEditUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !editingUser || editBusy) return;
    setEditBusy(true);
    setOpsError(null);
    setOpsNotice(null);
    try {
      await updateAdminUser(accessToken, editingUser.id, {
        username: editUsername.trim(),
        email: editEmail.trim(),
        role: editRole,
        trustTier: editTrustTier,
        elo2v2: editElo2v2,
        elo3v3: editElo3v3,
        ...(editNewPassword.trim().length > 0
          ? { newPassword: editNewPassword }
          : {}),
        reason: editReason.trim(),
      });
      setOpsNotice(`Updated user '${editUsername.trim()}'.`);
      setEditingUser(null);
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    } finally {
      setEditBusy(false);
    }
  };

  const handleConfirmDeleteUser = async (user: AdminUserSummaryDto) => {
    if (!accessToken) return;
    setOpsError(null);
    setOpsNotice(null);
    try {
      await deleteAdminUser(
        accessToken,
        user.id,
        `Ops manual deletion of '${user.username}'`
      );
      setConfirmDeleteUserId(null);
      setOpsNotice(`Deleted user '${user.username}'.`);
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  const handleToggleRegion = async (region: RegionCode, nextEnabled: boolean) => {
    if (!accessToken) return;
    setOpsError(null);
    try {
      await toggleAdminRegion(
        accessToken,
        region,
        nextEnabled,
        `Ops region toggle (${region} -> ${nextEnabled ? "enabled" : "disabled"})`
      );
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  const handleToggleMaintenance = async () => {
    if (!accessToken || !overview) return;
    setOpsError(null);
    try {
      const next = !overview.maintenanceMode;
      await toggleAdminMaintenance(
        accessToken,
        next,
        next
          ? "Ops console enabled maintenance mode"
          : "Ops console disabled maintenance mode"
      );
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  const handleCancelMatch = async (
    matchId: string,
    outcome: "CANCELLED" | "REMAKE"
  ) => {
    if (!accessToken) return;
    setOpsError(null);
    try {
      await cancelAdminMatch(
        accessToken,
        matchId,
        outcome,
        `Ops console marked match as ${outcome}`
      );
      await loadAll(accessToken, searchQuery);
    } catch (err) {
      if (err instanceof AdminApiError) setOpsError(err.message);
    }
  };

  // ---------------------------------------------------------------------------
  // Unauthenticated View (Admin Login + 1-Click Local Dev Bootstrap)
  // ---------------------------------------------------------------------------
  if (!accessToken) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <section
          className="rounded-xl border p-6 space-y-5"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-5 w-5"
                style={{ color: "var(--accent-text)" }}
                aria-hidden="true"
              />
              <h1 className="text-xl font-bold">{t("admin.signInTitle")}</h1>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {t("admin.signInHint")}
            </p>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleDevBootstrap()}
            className="w-full rounded-lg py-2.5 px-4 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-foreground)",
            }}
          >
            {t("admin.devBootstrapButton")}
          </button>

          <div
            className="border-t pt-4"
            style={{ borderColor: "var(--border)" }}
          >
            <form onSubmit={(e) => void handleSignIn(e)} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="admin-id"
                  className="text-xs font-medium block"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {t("auth.identifierLabel")}
                </label>
                <input
                  id="admin-id"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="admin-pass"
                  className="text-xs font-medium block"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {t("auth.passwordLabel")}
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--danger-bg)",
                    borderColor: "var(--danger)",
                    color: "var(--danger)",
                  }}
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-lg border py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                {t("auth.signInButton")}
              </button>
            </form>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Authenticated Live Ops Admin Console
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section
        className="rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold">
              {t("web.adminTitle")}
            </h1>
            <span
              className="rounded-md px-2.5 py-0.5 text-xs font-mono-num font-semibold"
              style={{
                backgroundColor: "var(--success-bg)",
                color: "var(--success)",
              }}
            >
              {t("admin.liveConnected")}
              {adminUsername ? ` · ${adminUsername}` : ""}
            </span>
          </div>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {t("web.adminSubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleMaintenance()}
            className="rounded-lg border px-3 py-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: overview?.maintenanceMode
                ? "var(--danger-bg)"
                : "var(--surface-elevated)",
              borderColor: overview?.maintenanceMode
                ? "var(--danger)"
                : "var(--border-strong)",
              color: overview?.maintenanceMode
                ? "var(--danger)"
                : "var(--text-primary)",
            }}
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {overview?.maintenanceMode
                ? t("admin.maintenanceToggleOff")
                : t("admin.maintenanceToggleOn")}
            </span>
          </button>

          <button
            type="button"
            disabled={loadingData}
            onClick={() => void loadAll(accessToken, searchQuery)}
            className="rounded-lg border px-3 py-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: "var(--surface-elevated)",
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("admin.refresh")}</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg border px-3 py-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("admin.signOut")}</span>
          </button>
        </div>
      </section>

      {opsError && (
        <div
          role="alert"
          className="rounded-lg border px-4 py-3 text-xs flex items-center gap-2"
          style={{
            backgroundColor: "var(--danger-bg)",
            borderColor: "var(--danger)",
            color: "var(--danger)",
          }}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{opsError}</span>
        </div>
      )}

      {opsNotice && (
        <div
          role="status"
          className="rounded-lg border px-4 py-3 text-xs font-medium"
          style={{
            backgroundColor: "var(--success-bg)",
            borderColor: "var(--success)",
            color: "var(--success)",
          }}
        >
          {opsNotice}
        </div>
      )}

      {/* Live System KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: t("admin.statUsers"), val: overview?.stats.totalUsers },
          { label: t("admin.statOnline"), val: overview?.stats.connectedSockets },
          { label: t("admin.statQueued"), val: overview?.stats.queuedPlayers },
          { label: t("admin.statMatches"), val: overview?.stats.activeMatches },
          { label: t("admin.statBans"), val: overview?.stats.activeBans },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border p-4"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {kpi.label}
            </div>
            <div className="text-2xl font-bold font-mono-num mt-1">
              {kpi.val ?? "—"}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Test User Generator (Dev Only) */}
      {overview?.devModeEnabled && (
        <section
          className="rounded-xl border p-5 space-y-4"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <UserPlus
                  className="h-4 w-4"
                  style={{ color: "var(--tone-blue)" }}
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold">{t("admin.testGenTitle")}</h2>
              </div>
              <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenHint")}
              </p>
            </div>
            <a
              href={DESKTOP_PREVIEW_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("admin.openDesktopPreview")} (:1420)</span>
            </a>
          </div>

          <form
            onSubmit={(e) => void handleGenerateTestUsers(e)}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end"
          >
            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenCount")}
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={genCount}
                onChange={(e) => setGenCount(Number(e.target.value))}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenPrefix")}
              </span>
              <input
                type="text"
                value={genPrefix}
                onChange={(e) => setGenPrefix(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenPassword")}
              </span>
              <input
                type="text"
                value={genPassword}
                onChange={(e) => setGenPassword(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenProvider")}
              </span>
              <select
                value={genProvider}
                onChange={(e) =>
                  setGenProvider(e.target.value as "steam" | "epic" | "both")
                }
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="steam">Steam (150h)</option>
                <option value="epic">Epic (T1)</option>
                <option value="both">Steam + Epic</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenElo2v2")}
              </span>
              <input
                type="number"
                min={100}
                max={3000}
                step={25}
                value={genElo2v2}
                onChange={(e) => setGenElo2v2(Number(e.target.value))}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("admin.testGenElo3v3")}
              </span>
              <input
                type="number"
                min={100}
                max={3000}
                step={25}
                value={genElo3v3}
                onChange={(e) => setGenElo3v3(Number(e.target.value))}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <button
              type="submit"
              disabled={genBusy}
              className="h-[34px] rounded-lg px-4 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("admin.testGenButton")}
            </button>
          </form>

          {createdBatch.length > 0 && (
            <div
              className="rounded-lg border p-3.5 space-y-2.5"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
              }}
            >
              <div className="text-xs font-bold uppercase tracking-wider">
                {t("admin.testGenCreatedTitle")}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {createdBatch.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono-num"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <div className="min-w-0 truncate">
                      <strong>{u.username}</strong>
                      <span
                        className="ml-2"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {u.password}
                      </span>
                      <span
                        className="ml-2 text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        (2v2:{u.elo2v2} / 3v3:{u.elo3v3})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(u.id, u.username)}
                      className="rounded border px-2 py-1 inline-flex items-center gap-1 text-[11px] cursor-pointer shrink-0"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-strong)",
                        color:
                          copiedId === u.id
                            ? "var(--success)"
                            : "var(--text-primary)",
                      }}
                    >
                      {copiedId === u.id ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedId === u.id ? "OK" : "User"}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* User Lookup & Inspection Table */}
      <section
        className="rounded-xl border p-5 space-y-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users
              className="h-4 w-4"
              style={{ color: "var(--accent-text)" }}
              aria-hidden="true"
            />
            <h2 className="text-base font-bold">
              {t("web.adminSections.users")} ({usersList.length})
            </h2>
          </div>

          <form
            onSubmit={(e) => void handleSearchSubmit(e)}
            className="flex gap-2 w-full sm:w-auto sm:min-w-[340px]"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("admin.searchPlaceholder")}
              className="flex-1 rounded-lg border px-3 py-1.5 text-xs"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="submit"
              className="rounded-lg border px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--surface-elevated)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("admin.searchButton")}</span>
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          {usersList.length === 0 ? (
            <p className="text-xs py-4" style={{ color: "var(--text-muted)" }}>
              {t("admin.noUsersFound")}
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr
                  className="border-b uppercase text-[11px]"
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--text-muted)",
                  }}
                >
                  <th className="py-2.5 pr-4">{t("admin.colUser")}</th>
                  <th className="py-2.5 pr-4">{t("admin.colPlatforms")}</th>
                  <th className="py-2.5 pr-4">{t("admin.colRatings")}</th>
                  <th className="py-2.5 pr-4">{t("admin.colStatus")}</th>
                  <th className="py-2.5 text-right">{t("admin.colActions")}</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const r2 = u.ratings.find((r) => r.mode === "2v2");
                  const r3 = u.ratings.find((r) => r.mode === "3v3");
                  const hasBan = u.activeSanctions.length > 0;
                  return (
                    <tr
                      key={u.id}
                      className="border-b"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{u.username}</span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-mono-num uppercase"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--text-secondary)",
                            }}
                          >
                            {u.role} · T{u.trustTier}
                          </span>
                        </div>
                        <div
                          className="text-[11px] font-mono-num mt-0.5"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {u.email}
                        </div>
                      </td>

                      <td className="py-3 pr-4 font-mono-num">
                        {u.linkedAccounts.length === 0 ? (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {u.linkedAccounts.map((acc) => (
                              <span
                                key={`${acc.provider}-${acc.providerUid}`}
                                className="rounded border px-1.5 py-0.5 text-[10.5px] uppercase"
                                style={{
                                  backgroundColor: "var(--bg-subtle)",
                                  borderColor: "var(--border)",
                                }}
                                title={acc.providerUid}
                              >
                                {acc.provider}
                                {acc.playtimeMinutesVerified !== null
                                  ? ` ${Math.round(acc.playtimeMinutesVerified / 60)}h`
                                  : ""}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 pr-4 font-mono-num">
                        <div>
                          2v2: <strong>{r2 ? r2.displayElo : 1000}</strong>{" "}
                          <span style={{ color: "var(--text-muted)" }}>
                            (L{r2 ? r2.level : 4} · {r2 ? `${r2.wins}W-${r2.losses}L` : "0W-0L"})
                          </span>
                        </div>
                        <div className="mt-0.5">
                          3v3: <strong>{r3 ? r3.displayElo : 1000}</strong>{" "}
                          <span style={{ color: "var(--text-muted)" }}>
                            (L{r3 ? r3.level : 4} · {r3 ? `${r3.wins}W-${r3.losses}L` : "0W-0L"})
                          </span>
                        </div>
                      </td>

                      <td className="py-3 pr-4 font-mono-num">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor:
                                u.presence === "offline"
                                  ? "var(--text-muted)"
                                  : "var(--success)",
                            }}
                          />
                          <span className="uppercase text-[11px]">
                            {u.presence}
                          </span>
                          <span style={{ color: "var(--text-muted)" }}>
                            · {u.deviceCount} HWID
                          </span>
                        </div>
                        {hasBan && (
                          <div
                            className="text-[11px] mt-1 font-semibold"
                            style={{ color: "var(--danger)" }}
                          >
                            {u.activeSanctions[0]?.banType}
                          </div>
                        )}
                      </td>

                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditUserModal(u)}
                            className="rounded border px-2 py-1 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: "var(--surface-elevated)",
                              borderColor: "var(--border-strong)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>{t("admin.actionEdit")}</span>
                          </button>

                          {hasBan ? (
                            <button
                              type="button"
                              onClick={() => void handleQuickUnban(u.id)}
                              className="rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: "var(--success-bg)",
                                borderColor: "var(--success)",
                                color: "var(--success)",
                              }}
                            >
                              {t("admin.actionUnban")}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleQuickBan(u.id, "queue_cooldown")
                                }
                                className="rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--bg-subtle)",
                                  borderColor: "var(--border-strong)",
                                  color: "var(--text-primary)",
                                }}
                              >
                                {t("admin.actionCooldown")}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleQuickBan(u.id, "permanent_hwid_ban")
                                }
                                className="rounded border px-2 py-1 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--danger-bg)",
                                  borderColor: "var(--danger)",
                                  color: "var(--danger)",
                                }}
                              >
                                <Ban className="h-3 w-3" aria-hidden="true" />
                                <span>{t("admin.actionPermBan")}</span>
                              </button>
                            </>
                          )}

                          {confirmDeleteUserId === u.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleConfirmDeleteUser(u)}
                                className="rounded border px-2 py-1 text-[11px] font-bold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--danger-bg)",
                                  borderColor: "var(--danger)",
                                  color: "var(--danger)",
                                }}
                              >
                                {t("admin.confirmDelete")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(null)}
                                className="rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--bg-subtle)",
                                  borderColor: "var(--border)",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                {t("admin.cancel")}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(u.id)}
                              className="rounded border px-2 py-1 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: "var(--bg-subtle)",
                                borderColor: "var(--danger)",
                                color: "var(--danger)",
                              }}
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>{t("admin.actionDelete")}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Region Flags + Active Matches + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Region Flags */}
        <section
          className="rounded-xl border p-5 space-y-3"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center gap-2">
            <Globe2
              className="h-4 w-4"
              style={{ color: "var(--accent-text)" }}
              aria-hidden="true"
            />
            <h2 className="text-sm font-bold">
              {t("web.adminSections.regions")}
            </h2>
          </div>
          <div className="space-y-2">
            {(overview?.regions ?? []).map((r) => (
              <div
                key={r.region}
                className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                }}
              >
                <div>
                  <div className="font-semibold">{t(`regions.${r.region}`)}</div>
                  <div
                    className="text-[11px] font-mono-num"
                    style={{ color: "var(--text-muted)" }}
                  >
                    2v2: {r.queued2v2} · 3v3: {r.queued3v3} · Waitlist:{" "}
                    {r.waitlistCount}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleRegion(r.region, !r.enabled)}
                  className="rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: r.enabled
                      ? "var(--success-bg)"
                      : "var(--surface)",
                    borderColor: r.enabled ? "var(--success)" : "var(--border)",
                    color: r.enabled ? "var(--success)" : "var(--text-muted)",
                  }}
                >
                  {r.enabled
                    ? t("admin.regionDisable")
                    : t("admin.regionEnable")}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Active / Recent Matches */}
        <section
          className="rounded-xl border p-5 space-y-3"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center gap-2">
            <Activity
              className="h-4 w-4"
              style={{ color: "var(--accent-text)" }}
              aria-hidden="true"
            />
            <h2 className="text-sm font-bold">
              {t("web.adminSections.matches")}
            </h2>
          </div>
          {(overview?.matches ?? []).length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {t("admin.noMatches")}
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(overview?.matches ?? []).map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border p-3 space-y-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-num">
                    <strong>
                      {m.mode.toUpperCase()} · {m.region}
                    </strong>
                    <span style={{ color: "var(--tone-blue)" }}>{m.status}</span>
                  </div>
                  <div
                    className="text-[11px] font-mono-num"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {m.arenaCode} · {m.playerCount}p ·{" "}
                    {new Date(m.createdAt).toLocaleTimeString()}
                  </div>
                  {["READY_CHECK", "LOBBY_ACTIVE", "IN_PROGRESS"].includes(
                    m.status
                  ) && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCancelMatch(m.id, "CANCELLED")
                        }
                        className="rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: "var(--danger-bg)",
                          borderColor: "var(--danger)",
                          color: "var(--danger)",
                        }}
                      >
                        {t("admin.actionCancelMatch")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancelMatch(m.id, "REMAKE")}
                        className="rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--border-strong)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {t("admin.actionRemakeMatch")}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Immutable Audit Log */}
        <section
          className="rounded-xl border p-5 space-y-3"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center gap-2">
            <FileText
              className="h-4 w-4"
              style={{ color: "var(--accent-text)" }}
              aria-hidden="true"
            />
            <h2 className="text-sm font-bold">
              {t("web.adminSections.audit")}
            </h2>
          </div>
          {(overview?.auditLogs ?? []).length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {t("admin.noAuditLogs")}
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(overview?.auditLogs ?? []).map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border p-3 space-y-1 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-num text-[11px]">
                    <strong>{a.action}</strong>
                    <span style={{ color: "var(--text-muted)" }}>
                      {new Date(a.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div style={{ color: "var(--text-secondary)" }}>
                    {a.reason}
                  </div>
                  <div
                    className="text-[10.5px] font-mono-num"
                    style={{ color: "var(--text-muted)" }}
                  >
                    by {a.actorUsername} · {a.targetType}:{a.targetId.slice(0, 8)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(9, 9, 11, 0.8)" }}
        >
          <div
            className="w-full max-w-lg rounded-xl border p-6 space-y-4"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-strong)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-user-modal-title" className="text-base font-bold">
                {t("admin.editModalTitle")} · {editingUser.username}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label={t("admin.cancel")}
                className="h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-secondary)",
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveEditUser(e)}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("auth.usernameLabel")}
                  </span>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("auth.emailLabel")}
                  </span>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("admin.editRoleLabel")}
                  </span>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <option value="player">player</option>
                    <option value="mod">mod</option>
                    <option value="senior_mod">senior_mod</option>
                    <option value="admin">admin</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("admin.editTrustTierLabel")}
                  </span>
                  <select
                    value={editTrustTier}
                    onChange={(e) =>
                      setEditTrustTier(Number(e.target.value) as TrustTier)
                    }
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <option value={0}>Tier 0 (Steam 50h+)</option>
                    <option value={1}>Tier 1 (SMS Verified)</option>
                    <option value={2}>Tier 2 (High-Value Prize)</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("admin.testGenElo2v2")}
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={3500}
                    value={editElo2v2}
                    onChange={(e) => setEditElo2v2(Number(e.target.value))}
                    className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("admin.testGenElo3v3")}
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={3500}
                    value={editElo3v3}
                    onChange={(e) => setEditElo3v3(Number(e.target.value))}
                    className="w-full rounded-lg border px-3 py-2 text-xs font-mono-num"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>
              </div>

              <label className="space-y-1 text-xs block">
                <span style={{ color: "var(--text-secondary)" }}>
                  {t("admin.editNewPasswordLabel")}
                </span>
                <input
                  type="password"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>

              <label className="space-y-1 text-xs block">
                <span style={{ color: "var(--text-secondary)" }}>
                  {t("admin.editReasonLabel")}
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {t("admin.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-foreground)",
                  }}
                >
                  {t("admin.editSaveButton")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
