#!/usr/bin/env -S node
import { Migration, MigrationCLI, col, lit, primaryKey } from "@prisma/orm-postgres/migration";
import type { Contract as End } from "../../snapshots/fd3c6cba42fa50018eb33df5683a766bba289a68eb495bb9419df839fb5d2d07/contract";
import endContract from "../../snapshots/fd3c6cba42fa50018eb33df5683a766bba289a68eb495bb9419df839fb5d2d07/contract.json" with { type: "json" };

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: "public" }),
      this.createTable({
        schema: "public",
        table: "GameSession",
        columns: [
          col("chatId", "text", { notNull: true, codecRef: { codecId: "pg/text@1" } }),
          col("id", "text", { notNull: true, codecRef: { codecId: "pg/text@1" } }),
          col("isActive", "bool", { notNull: true, codecRef: { codecId: "pg/bool@1" } }),
          col("lastQuestion", "int4", { notNull: true, codecRef: { codecId: "pg/int4@1" } }),
          col("numberOfCorrectAnswers", "int4", {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: "pg/int4@1" },
          }),
          col("packageID", "int4", { notNull: true, codecRef: { codecId: "pg/int4@1" } }),
          col("packageIndex", "int4", { notNull: true, codecRef: { codecId: "pg/int4@1" } }),
        ],
        constraints: [primaryKey(["id"])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
