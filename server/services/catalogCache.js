const { randomUUID } = require("node:crypto");
const redisClient = require("./redisClient");

const PREFIX = "learnflow:catalog:v1";
const VERSION_KEY = `${PREFIX}:version`;

// Executes a Redis command safely with fallback when Redis is unavailable.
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

// Reads cached published courses for the active catalog cache version.
function readCatalogCache() {
  return runCacheCommand("read", async (client) => {
    const version = (await client.get(VERSION_KEY)) ?? "initial";
    const key = `${PREFIX}:data:${version}`;
    const value = await client.get(key);
    return { key, courses: value === null ? null : JSON.parse(value) };
  }, null);
}

// Stores published courses in Redis under the given cache key.
function writeCatalogCache(key, courses) {
  return runCacheCommand("write", (client) =>
    client.set(key, JSON.stringify(courses), {
      expiration: { type: "EX", value: 60 },
    }), null);
}

// Rotates the catalog cache version key to invalidate stale entries.
function invalidateCatalogCache() {
  return runCacheCommand("invalidation", (client) =>
    client.set(VERSION_KEY, randomUUID()), null);
}

module.exports = { readCatalogCache, writeCatalogCache, invalidateCatalogCache };