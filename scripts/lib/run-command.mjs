import { execFileSync, spawnSync } from "node:child_process"

/** Runs a command with inherited output; throws when it fails. Arguments are never passed through a shell. */
export function runCommand(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options })
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed (exit ${result.status ?? result.signal})`)
}

/** A command's trimmed stdout, or undefined when it fails (e.g. git with no tags yet). */
export function readCommand(command, args, options = {}) {
  try {
    return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], ...options }).trim()
  } catch {
    return undefined
  }
}
