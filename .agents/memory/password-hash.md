---
name: Password hash salt
description: All password hashing must use the same salt prefix/suffix as usersNode.ts
---

## Rule
`createHash("sha256").update("tfpro_2024_multicorp_" + password + "_secure").digest("hex")`

This exact formula is used in `usersNode.ts` login validation. Any code that creates users (e.g. `organizationsNode.ts acceptInvitation`) must use the SAME formula or users won't be able to log in.

**Why:** organizationsNode.ts originally used plain sha256 without salt, which broke login for invitation-created accounts.

**How to apply:** Wherever `_createUser` is called and a passwordHash is constructed, use the salted formula above.
