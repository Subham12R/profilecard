db.getSiblingDB("profilecard").createUser({
  user: "card",
  pwd: process.env.CARD_DB_PASSWORD,
  roles: [{ role: "readWrite", db: "profilecard" }]
});
