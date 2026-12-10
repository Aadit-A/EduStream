const { createClient } = require("redis");

const redisClient = process.env.REDIS_URL
  ? createClient({
      url: process.env.REDIS_URL,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 1000,
      },
    })
  : null;

if (redisClient) {
  redisClient.on("ready", () => {
    console.log("[REDIS] Ready");
  });

  redisClient.on("error", (error) => {
    console.warn("[REDIS] Connection issue:", error.code || error.name);
  });
}

module.exports = redisClient;