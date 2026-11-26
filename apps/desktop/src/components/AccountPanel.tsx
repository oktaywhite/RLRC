import type {
  AuthSessionResponse,
  AuthUserDto,
  HwidFingerprintPayload,
  SecurityStatusResponse,
} from "@rlrc/shared-types";
import { CheckCircle2, KeyRound, Link2, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ApiError,
  linkSecondaryAccount,
  loginAccount,
  logoutSession,
  registerAccount,
  sandboxOnboard,
} from "../lib/api";

interface AccountPanelProps {
  session: AuthSessionResponse | null;
  deviceHwid: HwidFingerprintPayload | null;
  keyringBacked: boolean;
  securityStatus: SecurityStatusResponse | null;
  securityAlert: string | null;
  onSessionChange: (session: AuthSessionResponse | null) => void;
  onUserUpdate: (user: AuthUserDto) => void;
}

export function AccountPanel({
  session,
  deviceHwid,
  keyringBacked,
  securityStatus,
  securityAlert,
  onSessionChange,
  onUserUpdate,
}: AccountPanelProps) {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Step 1 Onboarding fields
  const [provider, setProvider] = useState<"steam" | "epic">("steam");
  const [providerUid, setProviderUid] = useState("76561198000000101");
  const [displayName, setDisplayName] = useState("PlayerOne");
  const [playtimeMinutes, setPlaytimeMinutes] = useState("3600");
  const [onboarding, setOnboarding] = useState<{
    token: string;
    provider: "steam" | "epic";
    requiresSms: boolean;
  } | null>(null);

  // Step 2 Register fields
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("+905551234567");
  const [smsCode, setSmsCode] = useState("000000");

  // Cross-progression link fields
  const [linkUid, setLinkUid] = useState("");
  const [linkDisplayName, setLinkDisplayName] = useState("");
  const [linkPlaytime, setLinkPlaytime] = useState("3600");

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const next = await loginAccount({
        identifier,
        password: loginPassword,
        deviceLabel: "RLRC Windows Desktop",
        hwid: deviceHwid ?? undefined,
      });
      onSessionChange(next);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.code}: ${err.message}` : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStep1Onboard = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await sandboxOnboard({
        provider,
        providerUid,
        displayName,
        playtimeMinutes:
          provider === "steam" ? Number.parseInt(playtimeMinutes, 10) || 0 : undefined,
      });
      setOnboarding({
        token: res.onboardingToken,
        provider: res.provider,
        requiresSms: res.requiresSms,
      });
    } catch (err) {
      setError(err instanceof ApiError ? `${err.code}: ${err.message}` : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStep2Register = async (e: FormEvent) => {
    e.preventDefault();
    if (!onboarding) return;
    setError(null);
    setBusy(true);
    try {
      const next = await registerAccount({
        onboardingToken: onboarding.token,
        username,
        email,
        password: regPassword,
        locale: i18n.language === "tr-TR" ? "tr-TR" : "en-US",
        phoneNumber: onboarding.requiresSms ? phoneNumber : undefined,
        smsCode: onboarding.requiresSms ? smsCode : undefined,
        deviceLabel: "RLRC Windows Desktop",
        hwid: deviceHwid ?? undefined,
      });
      setOnboarding(null);
      onSessionChange(next);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.code}: ${err.message}` : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!session) return;
    setBusy(true);
    try {
      await logoutSession(session.refreshToken);
    } catch {
      // Clear local session even if server is unreachable
    } finally {
      onSessionChange(null);
      setBusy(false);
    }
  };

  const handleLinkSecondary = async (
    targetProvider: "steam" | "epic",
    e: FormEvent
  ) => {
    e.preventDefault();
    if (!session) return;
    setError(null);
    setBusy(true);
    try {
      const onboardRes = await sandboxOnboard({
        provider: targetProvider,
        providerUid: linkUid,
        displayName: linkDisplayName || session.user.username,
        playtimeMinutes:
          targetProvider === "steam"
            ? Number.parseInt(linkPlaytime, 10) || 0
            : undefined,
      });
      const updated = await linkSecondaryAccount(
        session.accessToken,
        onboardRes.onboardingToken
      );
      onUserUpdate(updated.user);
      setLinkUid("");
      setLinkDisplayName("");
    } catch (err) {
      setError(err instanceof ApiError ? `${err.code}: ${err.message}` : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    const hasSteam = session.user.linkedAccounts.some((a) => a.provider === "steam");
    const hasEpic = session.user.linkedAccounts.some((a) => a.provider === "epic");
    const missingProvider: "steam" | "epic" | null = !hasSteam
      ? "steam"
      : !hasEpic
        ? "epic"
        : null;

    return (
      <div className="space-y-5 max-w-2xl">
        <section
          className="rounded-lg border p-5 space-y-4"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold">{session.user.username}</h1>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                {session.user.email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="rounded px-2.5 py-1 text-xs font-semibold font-mono-num border"
                style={{
                  backgroundColor: "var(--accent-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--accent-text)",
                }}
              >
                {t("auth.trustTierLabel")}: {session.user.trustTier}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLogout()}
                className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("auth.signOutButton")}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
            <h2 className="text-sm font-semibold">
              {t("auth.linkedAccountsTitle")}
            </h2>
            <div className="space-y-2">
              {session.user.linkedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-xs"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className="h-4 w-4"
                      style={{ color: "var(--success)" }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold uppercase">{acc.provider}</span>
                    <span className="font-mono-num" style={{ color: "var(--text-secondary)" }}>
                      {acc.providerUid}
                    </span>
                  </div>
                  {acc.playtimeMinutesVerified !== null && (
                    <span className="font-mono-num" style={{ color: "var(--text-muted)" }}>
                      {Math.floor(acc.playtimeMinutesVerified / 60)}h verified
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {missingProvider && (
            <form
              onSubmit={(e) => void handleLinkSecondary(missingProvider, e)}
              className="space-y-3 pt-3 border-t"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t("auth.linkSecondPlatform")} ({missingProvider.toUpperCase()})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={linkUid}
                  onChange={(e) => setLinkUid(e.target.value)}
                  placeholder={
                    missingProvider === "steam"
                      ? "76561198000000202"
                      : "epic-account-id"
                  }
                  className="rounded-md border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
                <input
                  value={linkDisplayName}
                  onChange={(e) => setLinkDisplayName(e.target.value)}
                  placeholder={t("auth.displayNameLabel")}
                  className="rounded-md border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              {missingProvider === "steam" && (
                <input
                  type="number"
                  value={linkPlaytime}
                  onChange={(e) => setLinkPlaytime(e.target.value)}
                  placeholder={t("auth.playtimeLabel")}
                  className="w-full rounded-md border px-3 py-2 text-xs font-mono-num"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              )}
              <button
                type="submit"
                disabled={busy}
                className="rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-foreground)",
                }}
              >
                {t("auth.linkSecondPlatform")}
              </button>
            </form>
          )}

          {/* Device Integrity & Windows OS Keyring Status */}
          <div
            className="rounded-md border p-3.5 space-y-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <ShieldCheck
                  className="h-4 w-4"
                  style={{
                    color: deviceHwid ? "var(--success)" : "var(--text-muted)",
                  }}
                  aria-hidden="true"
                />
                <span>{t("security.deviceFingerprintTitle")}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono-num">
                <span
                  className="rounded border px-2 py-0.5"
                  style={{
                    borderColor: "var(--border-strong)",
                    color: deviceHwid ? "var(--success)" : "var(--text-muted)",
                  }}
                >
                  {deviceHwid
                    ? `${t("security.deviceIntegrityOk")}${deviceHwid.tpmAvailable ? " · TPM" : ""}`
                    : t("security.deviceIntegrityPending")}
                </span>
                {keyringBacked && (
                  <span
                    className="inline-flex items-center gap-1 rounded border px-2 py-0.5"
                    style={{
                      borderColor: "var(--border-strong)",
                      color: "var(--tone-blue)",
                    }}
                  >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    {t("security.keyringActive")}
                  </span>
                )}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
              {t("security.deviceFingerprintHint")}
            </p>
            {securityStatus && securityStatus.activeSanctions.length > 0 && (
              <div
                role="alert"
                className="rounded border px-3 py-2 text-xs space-y-1"
                style={{
                  borderColor: "var(--danger)",
                  backgroundColor: "var(--danger-bg)",
                  color: "var(--danger)",
                }}
              >
                <div className="font-semibold">{t("security.sanctionBannerTitle")}</div>
                {securityStatus.activeSanctions.map((sanction) => (
                  <div key={sanction.id} className="font-mono-num text-[11px]">
                    [{sanction.banType}] {sanction.reason}
                  </div>
                ))}
              </div>
            )}
          </div>

          {(error || securityAlert) && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs"
              style={{
                borderColor: "var(--danger)",
                color: "var(--danger)",
              }}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error ?? securityAlert}</span>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <section
        className="rounded-lg border p-5 space-y-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold">
            {mode === "login" ? t("auth.signInTitle") : t("auth.registerTitle")}
          </h1>
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "login" ? "register" : "login"));
              setError(null);
            }}
            className="text-xs font-medium underline cursor-pointer"
            style={{ color: "var(--accent-text)" }}
          >
            {mode === "login"
              ? t("auth.switchToRegister")
              : t("auth.switchToLogin")}
          </button>
        </div>

        {mode === "login" ? (
          <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.identifierLabel")}
              </span>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.passwordLabel")}
              </span>
              <input
                required
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md py-2.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("auth.signInButton")}
            </button>
          </form>
        ) : !onboarding ? (
          <form onSubmit={(e) => void handleStep1Onboard(e)} className="space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              {t("auth.sandboxHint")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["steam", "epic"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setProvider(p);
                    setProviderUid(
                      p === "steam" ? "76561198000000101" : "epic-sandbox-101"
                    );
                  }}
                  aria-pressed={provider === p}
                  className="rounded-md border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      provider === p ? "var(--accent)" : "var(--surface-elevated)",
                    borderColor:
                      provider === p ? "var(--accent)" : "var(--border)",
                    color:
                      provider === p
                        ? "var(--accent-foreground)"
                        : "var(--text-primary)",
                  }}
                >
                  {p === "steam" ? t("auth.steamButton") : t("auth.epicButton")}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.providerUidLabel")}
              </span>
              <input
                required
                value={providerUid}
                onChange={(e) => setProviderUid(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm font-mono-num"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.displayNameLabel")}
              </span>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            {provider === "steam" && (
              <label className="block space-y-1 text-xs">
                <span style={{ color: "var(--text-secondary)" }}>
                  {t("auth.playtimeLabel")}
                </span>
                <input
                  required
                  type="number"
                  value={playtimeMinutes}
                  onChange={(e) => setPlaytimeMinutes(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm font-mono-num"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md py-2.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("auth.verifyPlatformButton")}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleStep2Register(e)} className="space-y-3">
            <div
              className="rounded-md border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-text)",
              }}
            >
              {t("auth.step2Title")} — {onboarding.provider.toUpperCase()}
            </div>

            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.usernameLabel")}
              </span>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.emailLabel")}
              </span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t("auth.passwordLabel")}
              </span>
              <input
                required
                type="password"
                minLength={10}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            {onboarding.requiresSms && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("auth.phoneLabel")}
                  </span>
                  <input
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm font-mono-num"
                    style={{
                      backgroundColor: "var(--surface-elevated)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span style={{ color: "var(--text-secondary)" }}>
                    {t("auth.smsCodeLabel")}
                  </span>
                  <input
                    required
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm font-mono-num"
                    style={{
                      backgroundColor: "var(--surface-elevated)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md py-2.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("auth.registerButton")}
            </button>
          </form>
        )}

        {(error || securityAlert) && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs"
            style={{
              borderColor: "var(--danger)",
              color: "var(--danger)",
            }}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error ?? securityAlert}</span>
          </div>
        )}
      </section>
    </div>
  );
}
