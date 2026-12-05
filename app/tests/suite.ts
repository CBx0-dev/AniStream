export * from "@test/utils/harness";

const target = typeof APPLICATION_TARGET !== "undefined" ? APPLICATION_TARGET : (process.env.APPLICATION_TARGET || "standalone");

if (target == "standalone") {
    await import("@test/utils/standalone");
} else {
    await import("@test/utils/client");
}

import "@test/utils/harness";