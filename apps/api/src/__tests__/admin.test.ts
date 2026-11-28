import {
  AdminCreateTestUsersRequestSchema,
  AdminUpdateUserRequestSchema,
} from "@rlrc/shared-types";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../auth/crypto.js";
import { loadConfig } from "../config.js";
import { buildServer } from "../server.js";

describe("Basic Ops Admin Console RBAC & Dev-Only Guard", () => {
  it("disables dev bootstrap and test-user generator endpoints in production (404)", async () => {
    const prodConfig = loadConfig({ NODE_ENV: "production" });
    const { app } = await buildServer(prodConfig);

    const bootstrapRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/dev/bootstrap",
      payload: {},
    });
    expect(bootstrapRes.statusCode).toBe(404);

    const genRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/dev/test-users",
      payload: { count: 2 },
    });
    expect(genRes.statusCode).toBe(404);

    await app.close();
  });

  it("enforces admin role RBAC on /api/v1/admin/* endpoints (401 unauth, 403 non-admin)", async () => {
    const config = loadConfig({ NODE_ENV: "test" });
    const { app } = await buildServer(config);

    // Unauthenticated -> 401
    const unauthRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
    });
    expect(unauthRes.statusCode).toBe(401);

    // Normal player token -> 403 ADMIN_REQUIRED
    const playerToken = await signAccessToken(
      {
        sub: "00000000-0000-4000-8000-000000000010",
        role: "player",
        username: "regular_player",
      },
      config.JWT_ACCESS_SECRET
    );

    const forbiddenOverview = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: { Authorization: `Bearer ${playerToken}` },
    });
    expect(forbiddenOverview.statusCode).toBe(403);
    expect((forbiddenOverview.json() as { code: string }).code).toBe(
      "ADMIN_REQUIRED"
    );

    const forbiddenTestUsers = await app.inject({
      method: "POST",
      url: "/api/v1/admin/dev/test-users",
      headers: { Authorization: `Bearer ${playerToken}` },
      payload: { count: 2 },
    });
    expect(forbiddenTestUsers.statusCode).toBe(403);

    const forbiddenEdit = await app.inject({
      method: "PATCH",
      url: "/api/v1/admin/users/00000000-0000-4000-8000-000000000010",
      headers: { Authorization: `Bearer ${playerToken}` },
      payload: { username: "hacked", reason: "unauthorized" },
    });
    expect(forbiddenEdit.statusCode).toBe(403);

    const forbiddenDelete = await app.inject({
      method: "DELETE",
      url: "/api/v1/admin/users/00000000-0000-4000-8000-000000000010",
      headers: { Authorization: `Bearer ${playerToken}` },
      payload: { reason: "unauthorized" },
    });
    expect(forbiddenDelete.statusCode).toBe(403);

    const editSchemaOk = AdminUpdateUserRequestSchema.safeParse({
      username: "pilot_updated",
      elo2v2: 1450,
      reason: "Test Elo adjustment",
    });
    expect(editSchemaOk.success).toBe(true);

    const editSchemaMissingReason = AdminUpdateUserRequestSchema.safeParse({
      username: "pilot_updated",
    });
    expect(editSchemaMissingReason.success).toBe(false);

    await app.close();
  });

  it("validates test-user batch generator limits (1-10 users, strong password)", () => {
    const valid = AdminCreateTestUsersRequestSchema.safeParse({
      count: 4,
      prefix: "pilot",
      password: "TestPass123!",
      provider: "steam",
      elo2v2: 1200,
      elo3v3: 1150,
    });
    expect(valid.success).toBe(true);

    const tooMany = AdminCreateTestUsersRequestSchema.safeParse({ count: 50 });
    expect(tooMany.success).toBe(false);

    const weakPass = AdminCreateTestUsersRequestSchema.safeParse({
      password: "123",
    });
    expect(weakPass.success).toBe(false);
  });
});
