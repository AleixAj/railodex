import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache: every page depends on who's logged in, so there's nothing
// worth storing between requests, and R2 (the usual cache) asks for a card on file.
export default defineCloudflareConfig({});
