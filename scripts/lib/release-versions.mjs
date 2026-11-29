// Pure version rules for version:bump and release:publish. Tested in release-versions.test.mjs.

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta)\.(\d+))?$/
export const CHANNELS = ["alpha", "beta", "latest"]

/** { major, minor, patch, channel, number } or a thrown error for anything else (no other prerelease names). */
export function parseVersion(version) {
  const match = VERSION_PATTERN.exec(version)
  if (match === null) throw new Error(`Unsupported version "${version}": use X.Y.Z, X.Y.Z-alpha.N or X.Y.Z-beta.N`)
  const [, major, minor, patch, channel, number] = match
  return { major: Number(major), minor: Number(minor), patch: Number(patch), channel: channel ?? "latest", number: number === undefined ? undefined : Number(number) }
}

const core = (parsed) => `${parsed.major}.${parsed.minor}.${parsed.patch}`

/** The next stable version. From a prerelease, patch/minor/major land on the release it was heading to when they match. */
function nextStable(parsed, kind) {
  const { major, minor, patch } = parsed
  const pre = parsed.channel !== "latest"
  if (kind === "patch") return pre ? core(parsed) : `${major}.${minor}.${patch + 1}`
  if (kind === "minor") return pre && patch === 0 ? core(parsed) : `${major}.${minor + 1}.0`
  return pre && minor === 0 && patch === 0 ? core(parsed) : `${major + 1}.0.0`
}

/** The next prerelease on a channel: from stable it opens the next minor; alpha → beta restarts at 0; beta → alpha is refused. */
function nextPrerelease(parsed, channel) {
  if (channel !== "alpha" && channel !== "beta") throw new Error("prerelease needs --channel alpha or --channel beta")
  if (parsed.channel === "latest") return `${parsed.major}.${parsed.minor + 1}.0-${channel}.0`
  if (parsed.channel === channel) return `${core(parsed)}-${channel}.${parsed.number + 1}`
  if (parsed.channel === "alpha") return `${core(parsed)}-beta.0`
  throw new Error(`${core(parsed)} is already in beta; it can't go back to alpha`)
}

/** The version after a bump: patch | minor | major | prerelease (with channel) | promote. */
export function nextVersion(current, kind, channel) {
  const parsed = parseVersion(current)
  if (kind === "patch" || kind === "minor" || kind === "major") return nextStable(parsed, kind)
  if (kind === "prerelease") return nextPrerelease(parsed, channel)
  if (kind === "promote") {
    if (parsed.channel === "latest") throw new Error(`${current} is already stable; nothing to promote`)
    return core(parsed)
  }
  throw new Error(`Unknown bump "${kind}": use patch, minor, major, prerelease --channel alpha|beta, or promote`)
}

/** Why this version may not go to this npm dist-tag, or null when it may. */
export function channelMismatch(version, channel) {
  if (!CHANNELS.includes(channel)) return `Unknown channel "${channel}": use alpha, beta or latest`
  const parsed = parseVersion(version)
  if (parsed.channel === channel) return null
  if (channel === "latest") return `${version} is a prerelease; it can't be published as latest (run version:bump -- promote first)`
  if (parsed.channel === "latest") return `${version} is stable; publish it with --channel latest`
  return `${version} is a ${parsed.channel} version; it can only go to --channel ${parsed.channel}`
}

/** The git tag for a version of this package. */
export const tagFor = (version) => `node-v${version}`

/** A dated CHANGELOG section from commit subjects, grouped by conventional-commit type. */
export function changelogSection({ version, date, subjects }) {
  const groups = { Features: [], Fixes: [], Other: [] }
  for (const subject of subjects) {
    const match = /^(\w+)(\([^)]*\))?!?:\s*(.+)$/.exec(subject)
    const type = match?.[1]
    const text = match?.[3] ?? subject
    const group = type === "feat" ? "Features" : type === "fix" ? "Fixes" : "Other"
    if (type === "chore" && /release|bump/i.test(text)) continue
    groups[group].push(`- ${text}`)
  }
  const lines = [`## ${version} (${date})`, ""]
  for (const [title, items] of Object.entries(groups)) if (items.length > 0) lines.push(`### ${title}`, "", ...items, "")
  if (lines.length === 2) lines.push("- No changes recorded since the last release.", "")
  return lines.join("\n")
}
