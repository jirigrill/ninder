-- CreateTable
CREATE TABLE "custom_name_interactions" (
    "id" SERIAL NOT NULL,
    "custom_name_id" INTEGER NOT NULL,
    "user_id" VARCHAR(255) NOT NULL,
    "action" VARCHAR(10) NOT NULL,
    "session_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_name_interactions_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "custom_name_interactions" ADD CONSTRAINT "custom_name_interactions_custom_name_id_fkey" FOREIGN KEY ("custom_name_id") REFERENCES "custom_names"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
