-- CreateTable
CREATE TABLE "custom_names" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "sex" VARCHAR(10) NOT NULL,
    "meaning" TEXT,
    "origin" TEXT,
    "session_id" INTEGER NOT NULL,
    "created_by" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_names_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_name_categories" (
    "custom_name_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "custom_name_categories_pkey" PRIMARY KEY ("custom_name_id","category_id")
);

-- AddForeignKey
ALTER TABLE "custom_names" ADD CONSTRAINT "custom_names_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "custom_name_categories" ADD CONSTRAINT "custom_name_categories_custom_name_id_fkey" FOREIGN KEY ("custom_name_id") REFERENCES "custom_names"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "custom_name_categories" ADD CONSTRAINT "custom_name_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
