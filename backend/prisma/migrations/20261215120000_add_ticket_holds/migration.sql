CREATE TABLE "TicketHold" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "tickets" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TicketHold_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TicketHold_userId_eventId_expiresAt_idx" ON "TicketHold"("userId", "eventId", "expiresAt");
CREATE INDEX "TicketHold_eventId_expiresAt_idx" ON "TicketHold"("eventId", "expiresAt");
ALTER TABLE "TicketHold" ADD CONSTRAINT "TicketHold_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketHold" ADD CONSTRAINT "TicketHold_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
