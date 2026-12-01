ALTER TABLE "JtTask"
 ADD COLUMN "calendarCategory" TEXT,
 ADD COLUMN "scheduleStart" TEXT,
 ADD COLUMN "scheduleEnd" TEXT,
 ADD COLUMN "scheduleTime" TEXT,
 ADD COLUMN "scheduleState" TEXT NOT NULL DEFAULT 'PLANNED';
