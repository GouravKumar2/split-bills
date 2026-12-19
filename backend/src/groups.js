const express = require("express");
const pool = require("./db");
const { HttpError } = require("./errors");
const { splitEqually, calculateBalances, suggestPayments } = require("./money");

const router = express.Router();

const MIN_AMOUNT = 100; // Rs 1
const MAX_AMOUNT = 10000000; // Rs 1,00,000
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isUuid = (v) => typeof v === "string" && UUID_RE.test(v);
const isValidAmount = (v, min) =>
  Number.isInteger(v) && v >= min && v <= MAX_AMOUNT;

// Runs all statements in a transaction on the same checked-out connection.
// Acquire the connection only when the transaction is ready to begin.
async function withTransaction(work) {
  let client;
  let transactionStarted = false;
  let releaseError;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await work(client);

    await client.query("COMMIT");
    transactionStarted = false;

    return result;
  } catch (err) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        // Discard a connection whose transaction state may be broken.
        releaseError = rollbackError;
      }
    }

    throw err;
  } finally {
    if (client) {
      client.release(releaseError);
    }
  }
}

// Loads the group's members, or throws 404 / 403.
async function loadGroupForMember(groupId, userId) {
  if (!isUuid(groupId)) {
    throw new HttpError(400, "Invalid group id");
  }

  const group = (
    await pool.query("SELECT * FROM groups WHERE id = $1", [groupId])
  ).rows[0];

  if (!group) {
    throw new HttpError(404, "Group not found");
  }

  const members = (
    await pool.query(
      `SELECT u.id, u.name FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = $1 ORDER BY u.name`,
      [groupId],
    )
  ).rows;

  if (!members.some((m) => m.id === userId)) {
    throw new HttpError(403, "You are not a member of this group");
  }

  return { group, members };
}

// GET /users - the seeded users (used by the "Create group" form)
router.get("/users", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email FROM users ORDER BY name",
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// POST /groups { name, memberIds }
router.post("/groups", async (req, res, next) => {
  try {
    const { name, memberIds } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      throw new HttpError(400, "Group name is required");
    }

    if (!Array.isArray(memberIds) || !memberIds.every(isUuid)) {
      throw new HttpError(400, "memberIds must be an array of user ids");
    }

    // The creator is always a member. Set removes duplicate IDs.
    const allIds = [...new Set([req.userId, ...memberIds])];

    if (allIds.length < 2) {
      throw new HttpError(400, "A group needs at least 2 members");
    }

    // Validate users before checking out a transaction connection.
    const found = await pool.query(
      "SELECT id FROM users WHERE id = ANY($1::uuid[])",
      [allIds],
    );

    if (found.rows.length !== allIds.length) {
      throw new HttpError(400, "One or more users do not exist");
    }

    // Insert the group and its memberships atomically.
    const group = await withTransaction(async (client) => {
      const insertedGroup = (
        await client.query(
          "INSERT INTO groups (name, created_by) VALUES ($1, $2) RETURNING *",
          [name.trim(), req.userId],
        )
      ).rows[0];

      for (const id of allIds) {
        await client.query(
          "INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)",
          [insertedGroup.id, id],
        );
      }

      return insertedGroup;
    });

    res.status(201).json({
      id: group.id,
      name: group.name,
      memberIds: allIds,
    });
  } catch (err) {
    next(err);
  }
});

// GET /groups - groups the logged-in user belongs to
router.get("/groups", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT g.id, g.name, g.created_at,
              (SELECT COUNT(*)::int FROM group_members WHERE group_id = g.id) AS member_count
       FROM groups g
       JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = $1
       ORDER BY g.created_at DESC`,
      [req.userId],
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// GET /groups/:id - members with balances, expenses (newest first),
// settlements and payment suggestions.
router.get("/groups/:id", async (req, res, next) => {
  try {
    const { group, members } = await loadGroupForMember(
      req.params.id,
      req.userId,
    );

    const expenseRows = (
      await pool.query(
        `SELECT id, description, amount, paid_by, created_at
         FROM expenses
         WHERE group_id = $1
         ORDER BY created_at DESC`,
        [group.id],
      )
    ).rows;

    const shareRows = (
      await pool.query(
        `SELECT es.expense_id, es.user_id, es.share
         FROM expense_shares es
         JOIN expenses e ON e.id = es.expense_id
         WHERE e.group_id = $1`,
        [group.id],
      )
    ).rows;

    const settlementRows = (
      await pool.query(
        `SELECT id, from_user, to_user, amount, created_at
         FROM settlements
         WHERE group_id = $1
         ORDER BY created_at DESC`,
        [group.id],
      )
    ).rows;

    const expenses = expenseRows.map((e) => ({
      id: e.id,
      description: e.description,
      amount: e.amount,
      paidBy: e.paid_by,
      createdAt: e.created_at,
      shares: shareRows
        .filter((s) => s.expense_id === e.id)
        .map((s) => ({
          userId: s.user_id,
          share: s.share,
        })),
    }));

    const settlements = settlementRows.map((s) => ({
      id: s.id,
      from: s.from_user,
      to: s.to_user,
      amount: s.amount,
      createdAt: s.created_at,
    }));

    // Calculate balances from expenses and settlements each time.
    const balances = calculateBalances(
      members.map((m) => m.id),
      expenses,
      settlements,
    );

    res.json({
      id: group.id,
      name: group.name,
      members: members.map((m) => ({
        id: m.id,
        name: m.name,
        balance: balances[m.id],
      })),
      expenses,
      settlements,
      suggestions: suggestPayments(balances),
    });
  } catch (err) {
    next(err);
  }
});

// POST /groups/:id/expenses { description, amount, paidBy }
router.post("/groups/:id/expenses", async (req, res, next) => {
  try {
    // Authorize and validate before acquiring a transaction connection.
    const { group, members } = await loadGroupForMember(
      req.params.id,
      req.userId,
    );

    const { description, amount, paidBy } = req.body || {};

    if (typeof description !== "string" || !description.trim()) {
      throw new HttpError(400, "Description is required");
    }

    if (!isValidAmount(amount, MIN_AMOUNT)) {
      throw new HttpError(
        400,
        "Amount must be a whole number of paise between 100 (Rs 1) and 10000000 (Rs 1,00,000)",
      );
    }

    if (!members.some((m) => m.id === paidBy)) {
      throw new HttpError(400, "paidBy must be a member of the group");
    }

    const shares = splitEqually(
      amount,
      members.map((m) => m.id),
    );

    // Insert the expense and every member's share atomically.
    const expense = await withTransaction(async (client) => {
      const insertedExpense = (
        await client.query(
          `INSERT INTO expenses
           (group_id, description, amount, paid_by)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [group.id, description.trim(), amount, paidBy],
        )
      ).rows[0];

      for (const share of shares) {
        await client.query(
          `INSERT INTO expense_shares
           (expense_id, user_id, share)
           VALUES ($1, $2, $3)`,
          [insertedExpense.id, share.userId, share.share],
        );
      }

      return insertedExpense;
    });

    res.status(201).json({
      id: expense.id,
      description: expense.description,
      amount: expense.amount,
      paidBy: expense.paid_by,
      createdAt: expense.created_at,
      shares,
    });
  } catch (err) {
    next(err);
  }
});

// POST /groups/:id/settlements { from, to, amount }
// Bonus: settle up
router.post("/groups/:id/settlements", async (req, res, next) => {
  try {
    const { group, members } = await loadGroupForMember(
      req.params.id,
      req.userId,
    );

    const { from, to, amount } = req.body || {};

    const isMember = (id) => members.some((m) => m.id === id);

    if (!isMember(from) || !isMember(to)) {
      throw new HttpError(400, "from and to must both be members of the group");
    }

    if (from === to) {
      throw new HttpError(400, "from and to must be different people");
    }

    if (!isValidAmount(amount, 1)) {
      throw new HttpError(
        400,
        "Amount must be a whole number of paise greater than 0",
      );
    }

    const row = (
      await pool.query(
        `INSERT INTO settlements
         (group_id, from_user, to_user, amount)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [group.id, from, to, amount],
      )
    ).rows[0];

    res.status(201).json({
      id: row.id,
      from: row.from_user,
      to: row.to_user,
      amount: row.amount,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
