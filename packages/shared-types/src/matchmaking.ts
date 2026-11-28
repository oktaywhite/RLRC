import { z } from "zod";
import {
  GameModeSchema,
  MatchStatusSchema,
  PartySizeSchema,
  RegionCodeSchema,
  TrustTierSchema,
} from "./schemas.js";

export const PresenceStatusSchema = z.enum([
  "online",
  "in_queue",
  "ready_check",
  "in_match",
  "offline",
]);
export type PresenceStatus = z.infer<typeof PresenceStatusSchema>;

export const TeamSideSchema = z.enum(["blue", "orange"]);
export type TeamSide = z.infer<typeof TeamSideSchema>;

export const LobbyChatChannelSchema = z.enum(["team", "all"]);
export type LobbyChatChannel = z.infer<typeof LobbyChatChannelSchema>;

export const FriendDtoSchema = z.object({
  friendshipId: z.string().uuid(),
  userId: z.string().uuid(),
  username: z.string(),
  trustTier: TrustTierSchema,
  presence: PresenceStatusSchema,
  status: z.enum(["pending", "accepted"]),
  direction: z.enum(["incoming", "outgoing", "mutual"]),
});
export type FriendDto = z.infer<typeof FriendDtoSchema>;

export const FriendListResponseSchema = z.object({
  friends: z.array(FriendDtoSchema),
  incomingRequests: z.array(FriendDtoSchema),
  outgoingRequests: z.array(FriendDtoSchema),
});
export type FriendListResponse = z.infer<typeof FriendListResponseSchema>;

export const SendFriendRequestSchema = z.object({
  username: z.string().trim().min(3).max(32),
});
export type SendFriendRequest = z.infer<typeof SendFriendRequestSchema>;

export const RespondFriendRequestSchema = z.object({
  accept: z.boolean(),
});
export type RespondFriendRequest = z.infer<typeof RespondFriendRequestSchema>;

export const PartyMemberDtoSchema = z.object({
  userId: z.string().uuid(),
  username: z.string(),
  trustTier: TrustTierSchema,
  isLeader: z.boolean(),
  displayElo: z.number().int(),
  presence: PresenceStatusSchema,
});
export type PartyMemberDto = z.infer<typeof PartyMemberDtoSchema>;

export const PartyDtoSchema = z.object({
  partyId: z.string().uuid(),
  inviteCode: z.string().min(6).max(12),
  leaderUserId: z.string().uuid(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  members: z.array(PartyMemberDtoSchema),
  effectiveMmr: z.number().int(),
  highMmrSpreadWarning: z.boolean(),
  createdAt: z.string().datetime(),
});
export type PartyDto = z.infer<typeof PartyDtoSchema>;

export const PartyInviteDtoSchema = z.object({
  partyId: z.string().uuid(),
  inviteCode: z.string(),
  fromUserId: z.string().uuid(),
  fromUsername: z.string(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  createdAt: z.string().datetime(),
});
export type PartyInviteDto = z.infer<typeof PartyInviteDtoSchema>;

export const CreatePartyRequestSchema = z.object({
  region: RegionCodeSchema.default("EU"),
  mode: GameModeSchema.default("2v2"),
});
export type CreatePartyRequest = z.infer<typeof CreatePartyRequestSchema>;

export const UpdatePartySettingsRequestSchema = z.object({
  region: RegionCodeSchema,
  mode: GameModeSchema,
});
export type UpdatePartySettingsRequest = z.infer<
  typeof UpdatePartySettingsRequestSchema
>;

export const JoinPartyByCodeRequestSchema = z.object({
  inviteCode: z.string().trim().min(6).max(12),
});
export type JoinPartyByCodeRequest = z.infer<typeof JoinPartyByCodeRequestSchema>;

export const InviteToPartyRequestSchema = z.object({
  targetUserId: z.string().uuid(),
});
export type InviteToPartyRequest = z.infer<typeof InviteToPartyRequestSchema>;

export const KickFromPartyRequestSchema = z.object({
  targetUserId: z.string().uuid(),
});
export type KickFromPartyRequest = z.infer<typeof KickFromPartyRequestSchema>;

export const RegionStatusDtoSchema = z.object({
  region: RegionCodeSchema,
  enabled: z.boolean(),
  waitlistCount: z.number().int().nonnegative(),
  queued2v2: z.number().int().nonnegative(),
  queued3v3: z.number().int().nonnegative(),
});
export type RegionStatusDto = z.infer<typeof RegionStatusDtoSchema>;

export const QueueCountsDtoSchema = z.object({
  region: RegionCodeSchema,
  mode: GameModeSchema,
  playersInQueue: z.number().int().nonnegative(),
  partiesInQueue: z.number().int().nonnegative(),
  estimatedWaitSeconds: z.number().int().nonnegative().nullable(),
});
export type QueueCountsDto = z.infer<typeof QueueCountsDtoSchema>;

export const QueueJoinRequestSchema = z.object({
  region: RegionCodeSchema,
  mode: GameModeSchema,
});
export type QueueJoinRequest = z.infer<typeof QueueJoinRequestSchema>;

export const QueueTicketDtoSchema = z.object({
  ticketId: z.string().uuid(),
  partyId: z.string().uuid(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  partySize: PartySizeSchema,
  effectiveMmr: z.number().int(),
  queuedAt: z.string().datetime(),
  expandedWindowElo: z.number().int().nonnegative(),
});
export type QueueTicketDto = z.infer<typeof QueueTicketDtoSchema>;

export const ReadyCheckStateDtoSchema = z.object({
  readyCheckId: z.string().uuid(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  totalPlayers: z.number().int().positive(),
  acceptedCount: z.number().int().nonnegative(),
  acceptedUserIds: z.array(z.string().uuid()),
  userAccepted: z.boolean(),
  expiresAt: z.string().datetime(),
  timeoutSeconds: z.number().int().positive(),
});
export type ReadyCheckStateDto = z.infer<typeof ReadyCheckStateDtoSchema>;

export const ReadyCheckRespondRequestSchema = z.object({
  readyCheckId: z.string().uuid(),
  accept: z.boolean(),
});
export type ReadyCheckRespondRequest = z.infer<
  typeof ReadyCheckRespondRequestSchema
>;

export const MatchPlayerDtoSchema = z.object({
  userId: z.string().uuid(),
  username: z.string(),
  teamSide: TeamSideSchema,
  partyId: z.string().uuid().nullable(),
  eloBefore: z.number().int(),
  isHost: z.boolean(),
});
export type MatchPlayerDto = z.infer<typeof MatchPlayerDtoSchema>;

export const LobbyChatMessageDtoSchema = z.object({
  id: z.string().uuid(),
  matchId: z.string().uuid(),
  senderId: z.string().uuid(),
  senderUsername: z.string(),
  channel: LobbyChatChannelSchema,
  teamSide: TeamSideSchema.nullable(),
  body: z.string().min(1).max(500),
  createdAt: z.string().datetime(),
});
export type LobbyChatMessageDto = z.infer<typeof LobbyChatMessageDtoSchema>;

export const SendLobbyChatRequestSchema = z.object({
  channel: LobbyChatChannelSchema,
  body: z.string().trim().min(1).max(500),
});
export type SendLobbyChatRequest = z.infer<typeof SendLobbyChatRequestSchema>;

export const MatchLobbyDtoSchema = z.object({
  matchId: z.string().uuid(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  status: MatchStatusSchema,
  arenaCode: z.string(),
  arenaLabel: z.string(),
  hostUserId: z.string().uuid().nullable(),
  roomName: z.string(),
  roomPassword: z.string(),
  createdAt: z.string().datetime(),
  startedAt: z.string().datetime().nullable(),
  joinDeadlineAt: z.string().datetime(),
  players: z.array(MatchPlayerDtoSchema),
  messages: z.array(LobbyChatMessageDtoSchema),
});
export type MatchLobbyDto = z.infer<typeof MatchLobbyDtoSchema>;

export const STANDARD_ARENA_POOL = [
  { code: "DFH_STADIUM", label: "DFH Stadium (Day)" },
  { code: "MANNFIELD_NIGHT", label: "Mannfield (Night)" },
  { code: "CHAMPIONS_FIELD", label: "Champions Field" },
  { code: "BECKWITH_PARK", label: "Beckwith Park" },
  { code: "UTOPIA_COLISEUM", label: "Utopia Coliseum (Dusk)" },
] as const;

export const READY_CHECK_TIMEOUT_SECONDS = 30;
export const LOBBY_NO_SHOW_DEADLINE_SECONDS = 300; // 5 minutes
export const MAX_PARTY_SIZE_PHASE1 = 2;

export const WsClientEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ping"),
    ts: z.number().int(),
  }),
  z.object({
    type: z.literal("hydrate_request"),
  }),
  z.object({
    type: z.literal("lobby_chat_send"),
    matchId: z.string().uuid(),
    channel: LobbyChatChannelSchema,
    body: z.string().trim().min(1).max(500),
  }),
]);
export type WsClientEvent = z.infer<typeof WsClientEventSchema>;

export const WsServerEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pong"),
    ts: z.number().int(),
    serverTs: z.number().int(),
  }),
  z.object({
    type: z.literal("hydrated"),
    maintenanceMode: z.boolean(),
    activeRegions: z.array(RegionCodeSchema),
    queueState: z.enum(["idle", "queued", "ready_check", "in_lobby"]),
    party: PartyDtoSchema.nullable().optional(),
    queueTicket: QueueTicketDtoSchema.nullable().optional(),
    readyCheck: ReadyCheckStateDtoSchema.nullable().optional(),
    activeMatch: MatchLobbyDtoSchema.nullable().optional(),
    queueCounts: z.array(QueueCountsDtoSchema).optional(),
  }),
  z.object({
    type: z.literal("queue_counts"),
    counts: z.array(QueueCountsDtoSchema),
  }),
  z.object({
    type: z.literal("party_updated"),
    party: PartyDtoSchema.nullable(),
  }),
  z.object({
    type: z.literal("party_invite_received"),
    invite: PartyInviteDtoSchema,
  }),
  z.object({
    type: z.literal("queue_updated"),
    ticket: QueueTicketDtoSchema.nullable(),
  }),
  z.object({
    type: z.literal("ready_check_started"),
    readyCheck: ReadyCheckStateDtoSchema,
  }),
  z.object({
    type: z.literal("ready_check_updated"),
    readyCheck: ReadyCheckStateDtoSchema,
  }),
  z.object({
    type: z.literal("ready_check_cancelled"),
    readyCheckId: z.string().uuid(),
    reason: z.enum(["declined", "timeout", "maintenance"]),
    dodgerUserIds: z.array(z.string().uuid()),
    requeued: z.boolean(),
  }),
  z.object({
    type: z.literal("match_lobby_created"),
    match: MatchLobbyDtoSchema,
  }),
  z.object({
    type: z.literal("match_lobby_updated"),
    match: MatchLobbyDtoSchema,
  }),
  z.object({
    type: z.literal("lobby_chat_message"),
    message: LobbyChatMessageDtoSchema,
  }),
  z.object({
    type: z.literal("presence_updated"),
    userId: z.string().uuid(),
    presence: PresenceStatusSchema,
  }),
  z.object({
    type: z.literal("friend_request_received"),
    request: FriendDtoSchema,
  }),
  z.object({
    type: z.literal("friends_updated"),
    reason: z.enum([
      "request_sent",
      "request_accepted",
      "request_declined",
      "friend_removed",
    ]),
    actorUsername: z.string().optional(),
  }),
  z.object({
    type: z.literal("maintenance_notice"),
    enabled: z.boolean(),
    message: z.string(),
  }),
  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string(),
  }),
]);
export type WsServerEvent = z.infer<typeof WsServerEventSchema>;
