-- CreateTable
CREATE TABLE "protocol_revisions" (
    "id" UUID NOT NULL,
    "protocol_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "reason" VARCHAR(500),
    "snapshot" JSONB NOT NULL,
    "actor_type" VARCHAR(40) NOT NULL DEFAULT 'LOCAL_ADMIN',
    "actor_id" VARCHAR(120),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "protocol_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "protocol_revisions_protocol_id_created_at_idx" ON "protocol_revisions"("protocol_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "protocol_revisions_protocol_id_version_key" ON "protocol_revisions"("protocol_id", "version");

-- AddForeignKey
ALTER TABLE "protocol_revisions" ADD CONSTRAINT "protocol_revisions_protocol_id_fkey" FOREIGN KEY ("protocol_id") REFERENCES "protocols"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
