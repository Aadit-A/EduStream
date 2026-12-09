const { randomUUID } = require("node:crypto");
const redisClient = require("./redisClient");

const PREFIX = "learnflow:catalog:v1";
const VERSION_KEY = `${PREFIX}:version`;

async function runCacheCommand(operation, command, fallback) {
  if (!redisClient?.isReady) return fallback;

  try {
    const client = redisClient.withCommandOptions({
      timeout: 250,
      rejectInFlight: true,
    });
    return await command(client);
  } catch (error) {
    console.warn(`[REDIS] Catalog ${operation} failed:`, error.code || error.name);
    return fallback;
  }
}

function readCatalogCache() {
  return runCacheCommand("read", async (client) => {
    const version = (await client.get(VERSION_KEY)) ?? "initial";
    const key = `${PREFIX}:data:${version}`;
    const value = await client.get(key);
    return { key, courses: value === null ? null : JSON.parse(value) };
  }, null);
}

function writeCatalogCache(key, courses) {
  return runCacheCommand("write", (client) =>
    client.set(key, JSON.stringify(courses), {
      expiration: { type: "EX", value: 60 },
    }), null);
}

function invalidateCatalogCache() {
  return runCacheCommand("invalidation", (client) =>
    client.set(VERSION_KEY, randomUUID()), null);
}

module.exports = { readCatalogCache, writeCatalogCache, invalidateCatalogCache };