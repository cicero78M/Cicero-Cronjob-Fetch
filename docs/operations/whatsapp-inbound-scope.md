# Outbound task gateway inbound scope

This worker does not consume incoming commands. waService loads clients.client_group and supplies taskGroupIds to createBaileysClient. The adapter installs the supported Baileys shouldIgnoreJid hook; the library acknowledges ignored incoming frames without decrypting unrelated historical chats. Registered task groups retain incoming messages and delivery/retry receipts. Protocol/server traffic is not filtered. Adapter calls without taskGroupIds retain their default behavior.

Do not apply this policy to interactive bots without first identifying their inbound consumers. A newly sent group is added before sock.sendMessage so destination changes do not block its receipts. At startup all registered client groups are loaded, including inactive groups, so an inactive client does not silently lose receipt handling for previously sent messages.

For repeated408/missedcron incidents, compare bounded CPU profiles and timer execution instead of increasing timeouts. Heavy libsignal fillMessageKeys/calculateMAC can starve heartbeat and exact cron ticks even when PM2 remains online. A profile after filtering should show reduced crypto cost, but ongoing monitoring remains necessary.

Deploy exactly one owner of the authenticated session. Stop the prior owner before candidate or controlled dispatch. Preserve authentication, private rollback configuration, unsent outbox evidence and hour state. Verify transport message IDs plus outbox sent timestamps, then restore automatic processing and save PM2. Never replay sent or historical dead-letter rows as a test.

Focused checks: tests/taskGatewayInboundPolicy.test.js, tests/baileysAdapter.test.js, tests/waOutboxWorkerService.test.js, tests/cronDirRequestFetchSosmed.processClient.test.js and tests/cronDirRequestFetchSosmed.distributedLock.test.js.
