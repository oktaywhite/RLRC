import type {
  AuthSessionResponse,
  FriendDto,
  FriendListResponse,
  PartyInviteDto,
  PresenceStatus,
} from "@rlrc/shared-types";
import {
  Check,
  Headphones,
  MicOff,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

interface SocialDockProps {
  session: AuthSessionResponse | null;
  apiConnected: boolean;
  friendData: FriendListResponse | null;
  incomingInvite: PartyInviteDto | null;
  incomingFriendRequest: FriendDto | null;
  socialNotice: string | null;
  socialError: string | null;
  onOpenAccount: () => void;
  onAddFriend: (username: string) => Promise<void>;
  onRespondFriend: (friendshipId: string, accept: boolean) => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onInviteFriendToParty: (userId: string) => Promise<void>;
  onAcceptPartyInvite: (inviteCode: string) => Promise<void>;
  onDismissPartyInvite: () => void;
  onDismissFriendRequest: () => void;
}

/**
 * Persistent 300px Right Social & Team Voice Panel (LoL / Valorant / FACEIT style).
 * Live Friends & WS Presence + 1-click Duo Party Invites (Zero fake friends).
 */
export function SocialDock({
  session,
  apiConnected,
  friendData,
  incomingInvite,
  incomingFriendRequest,
  socialNotice,
  socialError,
  onOpenAccount,
  onAddFriend,
  onRespondFriend,
  onRemoveFriend,
  onInviteFriendToParty,
  onAcceptPartyInvite,
  onDismissPartyInvite,
  onDismissFriendRequest,
}: SocialDockProps) {
  const { t } = useTranslation();
  const [usernameDraft, setUsernameDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const target = usernameDraft.trim();
    if (!target || busy) return;
    setBusy(true);
    try {
      await onAddFriend(target);
      setUsernameDraft("");
    } finally {
      setBusy(false);
    }
  };

  const presenceDotColor = (presence: PresenceStatus) => {
    switch (presence) {
      case "online":
        return "var(--success)";
      case "in_queue":
      case "ready_check":
        return "var(--tone-blue)";
      case "in_match":
        return "var(--tone-orange)";
      default:
        return "var(--text-muted)";
    }
  };

  const presenceLabel = (presence: PresenceStatus) => {
    switch (presence) {
      case "online":
        return t("lobby.socialOnline");
      case "in_queue":
        return t("matchmaking.presenceInQueue");
      case "ready_check":
        return t("matchmaking.presenceReadyCheck");
      case "in_match":
        return t("matchmaking.presenceInMatch");
      default:
        return t("lobby.socialOffline");
    }
  };

  return (
    <aside
      className="hidden lg:flex w-[300px] shrink-0 border-l flex-col h-full overflow-hidden"
      style={{
        backgroundColor: "var(--surface-solid)",
        borderColor: "var(--border)",
      }}
      aria-label={t("lobby.socialTitle")}
    >
      {/* Top Player Identity Header */}
      <button
        type="button"
        onClick={onOpenAccount}
        className="shrink-0 w-full text-left px-5 py-4 border-b flex items-center gap-3.5 transition-colors cursor-pointer"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          className="h-11 w-11 rounded-xl border flex items-center justify-center text-sm font-bold shrink-0"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-strong)",
            fontFamily: "var(--font-display)",
          }}
        >
          {session ? session.user.username.slice(0, 2).toUpperCase() : "RL"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">
            {session ? session.user.username : t("auth.signInButton")}
          </div>
          <div className="flex items-center gap-1.5 text-xs mt-0.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  session && apiConnected
                    ? "var(--success)"
                    : "var(--text-muted)",
              }}
              aria-hidden="true"
            />
            <span style={{ color: "var(--text-secondary)" }}>
              {session && apiConnected
                ? t("lobby.socialOnline")
                : t("lobby.socialOffline")}
            </span>
          </div>
        </div>
        <span
          className="text-xs font-mono-num font-semibold rounded-md border px-2 py-1"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          {session ? `T${session.user.trustTier}` : "—"}
        </span>
      </button>

      {/* Incoming Real-Time Friend Request Notification Banner */}
      {incomingFriendRequest && (
        <div
          role="status"
          className="shrink-0 px-4 py-3 border-b space-y-2"
          style={{
            backgroundColor: "var(--tone-blue-bg)",
            borderColor: "var(--tone-blue)",
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="truncate">
              {t("matchmaking.friendRequestBanner")}{" "}
              <strong style={{ color: "var(--tone-blue)" }}>
                {incomingFriendRequest.username}
              </strong>
            </span>
            <button
              type="button"
              onClick={onDismissFriendRequest}
              aria-label="Dismiss notification"
              className="cursor-pointer"
              style={{ color: "var(--text-muted)" }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onDismissFriendRequest();
                void onRespondFriend(incomingFriendRequest.friendshipId, true);
              }}
              className="flex-1 rounded-md py-1.5 text-[11px] font-bold uppercase cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("matchmaking.friendsAccept")}
            </button>
            <button
              type="button"
              onClick={() => {
                onDismissFriendRequest();
                void onRespondFriend(incomingFriendRequest.friendshipId, false);
              }}
              className="rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-secondary)",
              }}
            >
              {t("matchmaking.friendsDecline")}
            </button>
          </div>
        </div>
      )}

      {/* Live Social Confirmation Notice (e.g. Friend Request Accepted) */}
      {socialNotice && (
        <div
          role="status"
          className="shrink-0 px-4 py-2.5 border-b text-xs font-medium"
          style={{
            backgroundColor: "var(--success-bg)",
            borderColor: "var(--success)",
            color: "var(--success)",
          }}
        >
          {socialNotice}
        </div>
      )}

      {/* Incoming Real-Time Party Invite Banner */}
      {incomingInvite && (
        <div
          className="shrink-0 px-4 py-3 border-b space-y-2"
          style={{
            backgroundColor: "var(--tone-blue-bg)",
            borderColor: "var(--tone-blue)",
          }}
        >
          <div className="text-xs font-semibold">
            {t("matchmaking.partyInviteBanner")}{" "}
            <strong style={{ color: "var(--tone-blue)" }}>
              {incomingInvite.fromUsername}
            </strong>
          </div>
          <div
            className="text-[11px] font-mono-num"
            style={{ color: "var(--text-secondary)" }}
          >
            {incomingInvite.mode.toUpperCase()} · {incomingInvite.region}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void onAcceptPartyInvite(incomingInvite.inviteCode)}
              className="flex-1 rounded-md py-1.5 text-[11px] font-bold uppercase cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("matchmaking.friendsAccept")}
            </button>
            <button
              type="button"
              onClick={onDismissPartyInvite}
              className="rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-secondary)",
              }}
            >
              {t("matchmaking.friendsDecline")}
            </button>
          </div>
        </div>
      )}

      {/* Live Friends & Presence Section */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <span
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]"
            style={{ color: "var(--text-secondary)" }}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            {t("lobby.socialTitle")}
          </span>
          <span
            className="text-[11px] font-mono-num"
            style={{ color: "var(--text-muted)" }}
          >
            {friendData ? friendData.friends.length : 0}
          </span>
        </div>

        {!session ? (
          <div
            className="rounded-lg border p-4 text-xs leading-relaxed space-y-2.5"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <p>{t("lobby.signInToPlay")}</p>
            <button
              type="button"
              onClick={onOpenAccount}
              className="w-full rounded-md py-1.5 text-xs font-bold uppercase cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("lobby.openAccount")}
            </button>
          </div>
        ) : (
          <>
            {/* Add Friend Form */}
            <form
              onSubmit={(e) => void handleAddSubmit(e)}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={usernameDraft}
                onChange={(e) => setUsernameDraft(e.target.value)}
                placeholder={t("matchmaking.friendsAddPlaceholder")}
                maxLength={32}
                className="flex-1 min-w-0 rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
              <button
                type="submit"
                disabled={busy || usernameDraft.trim().length < 3}
                title={t("matchmaking.friendsAddButton")}
                aria-label={t("matchmaking.friendsAddButton")}
                className="h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            {socialError && (
              <p
                className="text-[11px] rounded-md px-2.5 py-1.5 border"
                style={{
                  backgroundColor: "var(--danger-bg)",
                  borderColor: "var(--danger)",
                  color: "var(--danger)",
                }}
              >
                {socialError}
              </p>
            )}

            {/* Incoming Friend Requests */}
            {friendData && friendData.incomingRequests.length > 0 && (
              <div className="space-y-2">
                <div
                  className="text-[10.5px] font-bold uppercase tracking-wider px-1"
                  style={{ color: "var(--tone-blue)" }}
                >
                  {t("matchmaking.friendsIncoming")} (
                  {friendData.incomingRequests.length})
                </div>
                {friendData.incomingRequests.map((req) => (
                  <div
                    key={req.friendshipId}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <span className="text-xs font-semibold truncate">
                      {req.username}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onRespondFriend(req.friendshipId, true)
                        }
                        title={t("matchmaking.friendsAccept")}
                        aria-label={t("matchmaking.friendsAccept")}
                        className="h-7 w-7 rounded-md flex items-center justify-center cursor-pointer"
                        style={{
                          backgroundColor: "var(--success-bg)",
                          color: "var(--success)",
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onRespondFriend(req.friendshipId, false)
                        }
                        title={t("matchmaking.friendsDecline")}
                        aria-label={t("matchmaking.friendsDecline")}
                        className="h-7 w-7 rounded-md flex items-center justify-center cursor-pointer"
                        style={{
                          backgroundColor: "var(--danger-bg)",
                          color: "var(--danger)",
                        }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Accepted Friends List */}
            {friendData && friendData.friends.length > 0 ? (
              <div className="space-y-2">
                {friendData.friends.map((friend) => (
                  <div
                    key={friend.friendshipId}
                    className="rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {friend.username}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: presenceDotColor(friend.presence),
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className="truncate"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {presenceLabel(friend.presence)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {confirmRemoveId === friend.friendshipId ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRemoveId(null);
                              void onRemoveFriend(friend.friendshipId);
                            }}
                            className="h-7 px-2 rounded-md border text-[10.5px] font-bold cursor-pointer"
                            style={{
                              backgroundColor: "var(--danger-bg)",
                              borderColor: "var(--danger)",
                              color: "var(--danger)",
                            }}
                          >
                            {t("matchmaking.friendsRemove")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            aria-label="Cancel remove friend"
                            className="h-7 w-7 rounded-md border flex items-center justify-center cursor-pointer"
                            style={{
                              backgroundColor: "var(--bg)",
                              borderColor: "var(--border)",
                              color: "var(--text-secondary)",
                            }}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void onInviteFriendToParty(friend.userId)
                            }
                            title={t("matchmaking.friendsInviteParty")}
                            aria-label={t("matchmaking.friendsInviteParty")}
                            className="h-7 px-2 rounded-md border inline-flex items-center gap-1 text-[10.5px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: "var(--bg)",
                              borderColor: "var(--border-strong)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>{t("matchmaking.friendsInviteParty")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmRemoveId(friend.friendshipId)
                            }
                            title={t("matchmaking.friendsRemove")}
                            aria-label={t("matchmaking.friendsRemove")}
                            className="h-7 w-7 rounded-md border flex items-center justify-center cursor-pointer"
                            style={{
                              backgroundColor: "var(--bg)",
                              borderColor: "var(--border)",
                              color: "var(--danger)",
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p
                className="text-xs leading-relaxed px-1"
                style={{ color: "var(--text-muted)" }}
              >
                {t("matchmaking.friendsEmpty")}
              </p>
            )}

            {/* Outgoing Pending Requests */}
            {friendData && friendData.outgoingRequests.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                <div
                  className="text-[10.5px] font-bold uppercase tracking-wider px-1"
                  style={{ color: "var(--text-muted)" }}
                >
                  {t("matchmaking.friendsOutgoing")} (
                  {friendData.outgoingRequests.length})
                </div>
                {friendData.outgoingRequests.map((req) => (
                  <div
                    key={req.friendshipId}
                    className="rounded-lg border px-3 py-1.5 flex items-center justify-between text-xs"
                    style={{
                      backgroundColor: "var(--bg)",
                      borderColor: "var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span className="truncate">{req.username}</span>
                    <button
                      type="button"
                      onClick={() => void onRemoveFriend(req.friendshipId)}
                      title={t("matchmaking.friendsRemove")}
                      aria-label={t("matchmaking.friendsRemove")}
                      className="cursor-pointer"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Compact Team Voice Dock (Honest Phase 1.5 Placeholder) */}
      <div
        className="shrink-0 h-[92px] border-t px-5 flex items-center justify-between gap-3"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">
            {t("desktop.voiceTitle")}
          </div>
          <div
            className="text-[11px] font-mono-num mt-0.5 truncate"
            style={{ color: "var(--text-muted)" }}
          >
            PHASE 1.5 · 0 RECORDING
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled
            aria-label="Microphone disabled until Phase 1.5"
            className="h-9 w-9 rounded-lg border flex items-center justify-center opacity-50 cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <MicOff className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled
            aria-label="Audio output disabled until Phase 1.5"
            className="h-9 w-9 rounded-lg border flex items-center justify-center opacity-50 cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
