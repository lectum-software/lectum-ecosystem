import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Prisma } from "@/external/generated/prisma/client";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionConversionEvidence } from "./conversion-evidence-repository";
import { DistributionExposureRepository } from "./exposure-repository";
import { lockPerformanceDay, PERFORMANCE_DAY_MS, performanceDay } from "./performance-day-lock";
import { DistributionPerformanceEvidence } from "./performance-evidence-repository";
import { DistributionPerformanceHistory } from "./performance-history-repository";
import {
  DistributionPerformanceRetention,
  performanceRetentionEnabled,
} from "./performance-retention-service";
import { DistributionPerformanceSnapshots } from "./performance-snapshot-repository";
import { DistributionProfileVisitEvidence } from "./profile-visit-evidence-repository";
import { DistributionRetentionEvidence } from "./retention-evidence-repository";

test("performance finalization preserves aggregates atomically before discarding detail", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activation = randomUUID(),
    professional = randomUUID(),
    visitor = randomUUID();
  const day = new Date("2026-01-02T00:00:00Z"),
    nextDay = new Date(day.getTime() + PERFORMANCE_DAY_MS);
  const service = new DistributionPerformanceSnapshots(db, activation);
  const where = { activation_id_day: { activation_id: activation, day } };
  const exposureWhere = { activation_id: activation, issued_at: { gte: day, lt: nextDay } };
  const guard = Prisma.raw(`"qa_archive_guard_${randomUUID().replaceAll("-", "")}"`);
  let guardCreated = false;
  try {
    await db.user.create({
      data: {
        id: professional,
        name: "Archive QA",
        email: `${professional}@example.invalid`,
        role: "psicologo",
      },
    });
    await db.distribution_activation.create({ data: { id: activation, activated_at: day } });
    const seed = async (qualified: boolean, at = day) =>
      db.distribution_video_exposure.create({
        data: {
          id: randomUUID(),
          activation_id: activation,
          professional_id: professional,
          visitor_key: `v:${visitor}`,
          video_key: "video-a",
          context_key: "home",
          issued_at: at,
          qualified,
          effective_ms: qualified ? 5000 : 0,
          duration_ms: 20000,
          unique_watched_ms: qualified ? 5000 : 0,
          retention_effective_ms: qualified ? 5000 : 0,
          retention_tier: qualified ? 25 : 0,
        },
      });
    const watched = await seed(true),
      converted = await seed(false),
      future = await seed(true, nextDay);
    for (const action of ["useful", "save", "share", "favoriteProfessional"])
      await db.distribution_video_action.create({
        data: {
          exposure_id: watched.id,
          action,
          source_key: randomUUID(),
          occurred_at: nextDay,
        },
      });
    await db.distribution_profile_entry.create({
      data: { id: randomUUID(), exposure_id: watched.id, occurred_at: nextDay },
    });
    await db.distribution_video_memory.create({
      data: {
        activation_id: activation,
        visitor_key: `v:${visitor}`,
        video_key: "video-a",
        professional_id: professional,
        seen: true,
        last_exposure_at: day,
      },
    });
    const contact = await db.contact_request.create({
      data: {
        psychologist_id: professional,
        visitor_key: visitor,
        channel: "whatsapp",
        distribution_confirmed: true,
        distribution_exposure_id: converted.id,
        createdAt: nextDay,
      },
    });
    const provisional = (await service.capture(day))!;
    assert.equal(provisional.format_version, 1);

    await t.test(
      "pending contacts and capacity refuse deletion or summary replacement",
      async () => {
        const retention = new DistributionPerformanceRetention(db, activation, () => true);
        const inventory = await retention.inspectNext();
        assert.equal(inventory.status, "blocked");
        if (inventory.status !== "blocked") throw new Error("Expected blocked inventory");
        assert.equal(inventory.reason, "pending_contacts");
        assert.equal(inventory.exposures, 2);
        assert.equal((await retention.runOne()).status, "blocked");
        await assert.rejects(service.finalize(day), /pending contacts/);
        assert.deepEqual(
          await db.distribution_performance_snapshot.findUnique({ where }),
          provisional,
        );
        assert.equal(await db.distribution_video_exposure.count({ where: exposureWhere }), 2);
        await assert.rejects(
          new DistributionPerformanceSnapshots(db, activation, 1).finalize(day),
          /safe limit/,
        );
        await assert.rejects(
          new DistributionPerformanceSnapshots(db, activation, 0).finalize(day),
          /Invalid/,
        );
        await new DistributionContactResults(db, activation).record(contact.id);
      },
    );

    await t.test("a delete failure rolls back the newly finalized summary", async () => {
      await db.$executeRaw(
        Prisma.sql`CREATE TABLE ${guard} (exposure_id text PRIMARY KEY REFERENCES distribution_video_exposures(id) ON DELETE RESTRICT)`,
      );
      guardCreated = true;
      await db.$executeRaw(Prisma.sql`INSERT INTO ${guard} (exposure_id) VALUES (${watched.id})`);
      await assert.rejects(service.finalize(day));
      assert.deepEqual(
        await db.distribution_performance_snapshot.findUnique({ where }),
        provisional,
      );
      assert.equal(await db.distribution_video_exposure.count({ where: exposureWhere }), 2);
      assert.equal(
        await db.distribution_video_action.count({ where: { exposure_id: watched.id } }),
        4,
      );
      await db.$executeRaw(Prisma.sql`DROP TABLE ${guard}`);
      guardCreated = false;
    });

    await t.test("inconsistent aggregate refuses finalization and preserves detail", async () => {
      await db.distribution_video_exposure.update({
        where: { id: watched.id },
        data: { retention_effective_ms: 6000 },
      });
      await assert.rejects(service.finalize(day), /Invalid historical performance totals/);
      assert.equal(await db.distribution_video_exposure.count({ where: exposureWhere }), 2);
      assert.deepEqual(
        await db.distribution_performance_snapshot.findUnique({ where }),
        provisional,
      );
      await db.distribution_video_exposure.update({
        where: { id: watched.id },
        data: { retention_effective_ms: 5000 },
      });
    });

    await t.test("concurrent finalizations commit the same durable receipt once", async () => {
      const [a, b] = await Promise.all([service.finalize(day), service.finalize(day)]);
      assert.ok(a);
      assert.deepEqual(a, b);
      assert.equal(a.format_version, 2);
      const metrics = a.metrics as unknown as { totals: Record<string, number> }[];
      assert.equal(metrics[0].totals.deliveries, 2);
      assert.equal(metrics[0].totals.qualified, 1);
      assert.equal(metrics[0].totals.opportunities, 2);
      assert.equal(metrics[0].totals.conversions, 1);
      assert.equal(metrics[0].totals.tier25, 1);
      assert.equal(metrics[0].totals.effectiveMs, 5000);
      assert.equal(metrics[0].totals.visits, 1);
      assert.equal(metrics[0].totals.favorites, 1);
      assert.equal(JSON.stringify(a.metrics).includes(visitor), false);
      assert.equal(await db.distribution_video_exposure.count({ where: exposureWhere }), 0);
      assert.ok(await db.distribution_video_exposure.findUnique({ where: { id: future.id } }));
      assert.equal(
        await db.distribution_video_action.count({ where: { exposure_id: watched.id } }),
        0,
      );
      assert.equal(
        await db.distribution_profile_entry.count({ where: { exposure_id: watched.id } }),
        0,
      );
      assert.equal(
        (await db.contact_request.findUniqueOrThrow({ where: { id: contact.id } }))
          .distribution_exposure_id,
        null,
      );
      assert.equal(
        await db.distribution_contact_result.count({ where: { activation_id: activation } }),
        1,
      );
      assert.equal(
        await db.distribution_video_memory.count({
          where: { activation_id: activation, seen: true },
        }),
        1,
      );
      assert.deepEqual(await service.capture(day), a);
      assert.deepEqual(await service.finalize(day), a);
    });

    await t.test("closed history reads saved metrics, not empty raw rows", async () => {
      const history = await new DistributionPerformanceHistory(db, activation).read({
        professionalId: professional,
        contextKey: "home",
        videoKeys: ["video-a"],
        from: day,
        until: nextDay,
      });
      assert.equal(history?.status, "complete");
      if (history?.status !== "complete") throw new Error("Expected closed history");
      assert.equal(history.provisional, false);
      assert.equal(history.videos.get("video-a")?.conversion.conversions, 1);
      assert.equal(history.videos.get("video-a")?.qualifiedOpportunities, 1);
      const input = {
        professionalId: professional,
        contextKey: "home",
        videoKeys: ["video-a"],
        from: day,
        until: nextDay,
      };
      for (const reader of [
        new DistributionConversionEvidence(db, activation),
        new DistributionPerformanceEvidence(db, activation),
        new DistributionProfileVisitEvidence(db, activation),
        new DistributionRetentionEvidence(db, activation),
      ]) {
        await assert.rejects(reader.read(input), /requires consolidated history/);
        assert.ok(
          await reader.read({
            ...input,
            from: nextDay,
            until: new Date(nextDay.getTime() + PERFORMANCE_DAY_MS),
          }),
        );
      }
      await assert.rejects(
        new DistributionExposureRepository(db, activation).qualifiedCounts(professional, "home", [
          "video-a",
        ]),
        /requires consolidated history/,
      );
      const viewer = { userId: null, visitorKey: visitor, measurementAllowed: true };
      const staleClock = new DistributionExposureRepository(
        db,
        activation,
        async () => true,
        () => new Date(day.getTime() + 10000),
      );
      assert.equal(
        await staleClock.record(
          viewer,
          {
            id: watched.id,
            professionalId: professional,
            videoKey: "video-a",
            contextKey: "home",
            issuedAt: day,
          },
          [],
        ),
        "unavailable",
      );
      assert.equal(await db.distribution_video_exposure.count({ where: exposureWhere }), 0);
    });

    await t.test("recent days remain detailed and cannot be finalized", async () => {
      const recent = new Date(performanceDay(new Date()).getTime() - PERFORMANCE_DAY_MS);
      const row = await seed(true, recent);
      await assert.rejects(service.finalize(recent), /within retention/);
      assert.ok(await db.distribution_video_exposure.findUnique({ where: { id: row.id } }));
      await assert.rejects(service.finalize(new Date(NaN)), /UTC day/);
    });

    await t.test("finalization waits for an in-flight writer before capturing", async () => {
      let release!: () => void, acquired!: () => void;
      const held = new Promise<void>((resolve) => {
        acquired = resolve;
      });
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      const writer = db.$transaction(
        async (tx) => {
          await lockPerformanceDay(tx, activation, nextDay, "shared");
          acquired();
          await released;
          await tx.distribution_video_exposure.update({
            where: { id: future.id },
            data: { effective_ms: 6000 },
          });
        },
        { timeout: 15000 },
      );
      await held;
      const finalizing = service.finalize(nextDay);
      try {
        const key = JSON.stringify([activation, nextDay.toISOString()]);
        let waiting = false;
        for (let attempt = 0; attempt < 100 && !waiting; attempt++) {
          const rows = await db.$queryRaw<{ waiting: boolean }[]>`
            SELECT EXISTS (SELECT 1 FROM pg_locks
              WHERE classid = 485 AND mode = 'ExclusiveLock' AND NOT granted
                AND objid::bigint = (hashtext(${key})::bigint & 4294967295)) AS waiting`;
          waiting = rows[0].waiting;
          if (!waiting) await new Promise((resolve) => setTimeout(resolve, 20));
        }
        assert.equal(waiting, true, "finalizer must actually wait on the writer's day lock");
      } finally {
        release();
      }
      await writer;
      const closed = (await finalizing)!;
      const metrics = closed.metrics as unknown as { totals: Record<string, number> }[];
      assert.equal(metrics[0].totals.effectiveMs, 6000);
    });

    await t.test(
      "bounded retention is opt-in, inventories without writes and closes empty days",
      async () => {
        assert.equal(performanceRetentionEnabled({}), false);
        assert.equal(
          performanceRetentionEnabled({ VIDEO_DISTRIBUTION_RETENTION_ENABLED: "true" }),
          false,
        );
        assert.equal(
          performanceRetentionEnabled({
            VIDEO_DISTRIBUTION_RETENTION_ENABLED: "true",
            VIDEO_DISTRIBUTION_RESULTS_ENABLED: "true",
          }),
          true,
        );
        const disabled = new DistributionPerformanceRetention(db, activation, () => false);
        assert.deepEqual(await disabled.runOne(), { status: "disabled" });
        const inactive = new DistributionPerformanceRetention(db, randomUUID(), () => true);
        assert.deepEqual(await inactive.inspectNext(), { status: "inactive" });
        const retention = new DistributionPerformanceRetention(db, activation, () => true);
        const before = await db.distribution_performance_snapshot.count({
          where: { activation_id: activation },
        });
        const inventory = await retention.inspectNext();
        assert.equal(inventory.status, "ready");
        if (inventory.status !== "ready") throw new Error("Expected next day");
        assert.equal(inventory.day.getTime(), nextDay.getTime() + PERFORMANCE_DAY_MS);
        assert.equal(inventory.exposures, 0);
        assert.equal(
          await db.distribution_performance_snapshot.count({
            where: { activation_id: activation },
          }),
          before,
        );
        // Pausing after inventory also prevents mutation.
        let calls = 0;
        const pausing = new DistributionPerformanceRetention(db, activation, () => ++calls === 1);
        assert.deepEqual(await pausing.runOne(), { status: "disabled" });
        assert.equal(
          await db.distribution_performance_snapshot.count({
            where: { activation_id: activation },
          }),
          before,
        );
        assert.equal((await retention.runOne()).status, "finalized");
        assert.equal(
          await db.distribution_performance_snapshot.count({
            where: { activation_id: activation },
          }),
          before + 1,
        );
        const following = await retention.inspectNext();
        assert.equal(following.status, "ready");
        if (following.status === "ready")
          assert.equal(following.day.getTime(), inventory.day.getTime() + PERFORMANCE_DAY_MS);
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activation } }),
          1,
        );
      },
    );
  } finally {
    if (guardCreated) await db.$executeRaw(Prisma.sql`DROP TABLE ${guard}`);
    await db.distribution_performance_snapshot.deleteMany({ where: { activation_id: activation } });
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activation } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activation } });
    await db.distribution_video_memory.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.user.deleteMany({ where: { id: professional } });
    await db.$disconnect();
  }
});
