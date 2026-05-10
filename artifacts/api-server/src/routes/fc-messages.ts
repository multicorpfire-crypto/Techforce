import { Router } from "express";
import { db } from "@workspace/db";
import { fcMessagesTable, fcThreadsTable } from "@workspace/db";
import { eq, or, and } from "drizzle-orm";
import {
  ListMessagesQueryParams,
  SendMessageBody,
} from "@workspace/api-zod";

const router = Router();

router.get("/messages/unread-count", async (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!userId) { res.json({ count: 0 }); return; }
  const msgs = await db.select().from(fcMessagesTable).where(
    and(eq(fcMessagesTable.recipientId, userId), eq(fcMessagesTable.read, false))
  );
  res.json({ count: msgs.length });
});

router.get("/messages/threads", async (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!userId) { res.json([]); return; }
  const threads = await db.select().from(fcThreadsTable).where(
    or(eq(fcThreadsTable.participant1Id, userId), eq(fcThreadsTable.participant2Id, userId))
  );
  const unreadMsgs = await db.select().from(fcMessagesTable).where(
    and(eq(fcMessagesTable.recipientId, userId), eq(fcMessagesTable.read, false))
  );
  const unreadByThread = unreadMsgs.reduce((acc, m) => {
    acc[m.threadId] = (acc[m.threadId] ?? 0) + 1;
    return acc;
  }, {} as Record<number, number>);

  res.json(threads.map(t => {
    const isP1 = t.participant1Id === userId;
    return {
      id: t.id,
      participantId: isP1 ? t.participant2Id : t.participant1Id,
      participantName: isP1 ? t.participant2Name : t.participant1Name,
      participantRole: isP1 ? t.participant2Role : t.participant1Role,
      lastMessage: t.lastMessage,
      lastMessageAt: t.lastMessageAt.toISOString(),
      unreadCount: unreadByThread[t.id] ?? 0,
    };
  }));
});

router.get("/messages", async (req, res) => {
  const params = ListMessagesQueryParams.parse(req.query);
  if (!params.threadId) { res.json([]); return; }
  const msgs = await db.select().from(fcMessagesTable)
    .where(eq(fcMessagesTable.threadId, params.threadId))
    .orderBy(fcMessagesTable.createdAt);

  // Mark as read for the querying user
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (userId) {
    await db.update(fcMessagesTable).set({ read: true }).where(
      and(eq(fcMessagesTable.threadId, params.threadId), eq(fcMessagesTable.recipientId, userId))
    );
  }

  res.json(msgs.map(m => ({
    id: m.id,
    threadId: m.threadId,
    senderId: m.senderId,
    senderName: m.senderName,
    senderRole: m.senderRole,
    recipientId: m.recipientId,
    recipientName: m.recipientName,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    read: m.read,
  })));
});

router.post("/messages", async (req, res) => {
  const body = SendMessageBody.parse(req.body);
  const senderId = Number(req.query.userId ?? 1);
  const senderName = (req.query.userName as string) ?? "User";
  const senderRole = (req.query.userRole as string) ?? "manager";
  const recipientId = body.recipientId;
  const recipientName = (req.query.recipientName as string) ?? "Recipient";
  const recipientRole = (req.query.recipientRole as string) ?? "manager";

  let threadId = body.threadId ?? null;

  if (!threadId) {
    // Find existing thread
    const existing = await db.select().from(fcThreadsTable).where(
      or(
        and(eq(fcThreadsTable.participant1Id, senderId), eq(fcThreadsTable.participant2Id, recipientId)),
        and(eq(fcThreadsTable.participant1Id, recipientId), eq(fcThreadsTable.participant2Id, senderId))
      )
    );
    if (existing.length > 0) {
      threadId = existing[0].id;
    } else {
      const [thread] = await db.insert(fcThreadsTable).values({
        participant1Id: senderId,
        participant1Name: senderName,
        participant1Role: senderRole,
        participant2Id: recipientId,
        participant2Name: recipientName,
        participant2Role: recipientRole,
        lastMessage: body.body,
        lastMessageAt: new Date(),
      }).returning();
      threadId = thread.id;
    }
  }

  // Update thread last message
  await db.update(fcThreadsTable).set({ lastMessage: body.body, lastMessageAt: new Date() }).where(eq(fcThreadsTable.id, threadId));

  const [msg] = await db.insert(fcMessagesTable).values({
    threadId,
    senderId,
    senderName,
    senderRole,
    recipientId,
    recipientName,
    body: body.body,
    read: false,
  }).returning();

  res.status(201).json({
    id: msg.id,
    threadId: msg.threadId,
    senderId: msg.senderId,
    senderName: msg.senderName,
    senderRole: msg.senderRole,
    recipientId: msg.recipientId,
    recipientName: msg.recipientName,
    body: msg.body,
    createdAt: msg.createdAt.toISOString(),
    read: msg.read,
  });
});

export default router;
