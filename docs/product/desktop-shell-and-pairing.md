# Desktop shell and pairing contract

Status: `planned`. This note records the architectural options for wrapping the existing local
web workspace as a desktop application and drafts the companion pairing-record contract. No
desktop package or companion daemon is implemented yet. Because `seed`'s capability ledger
does not currently name a pairing record, this contract draft lives here until scheduled into
a system repository. [ADR-0005](../adr/0005-web-app-context-routes.md) is left untouched here
while its status wording remains open for owner confirmation.

This specification defines no listener, opens no port, and adds no network code.

## Desktop shell options (planned)

`bloom` already provides the local web workspace, setup flow, session gate, and operating
system credential-store adapters ([operability](../operability.md),
[model access](model-access.md)). A desktop application wraps that existing workspace surface
rather than building a separate application core.

| Option | Credential store | Auto-update | Trade-off |
| --- | --- | --- | --- |
| 1. System-webview shell over the local web workspace | Reuses bloom's OS credential-store adapters per desktop OS; keys stay out of app config | Signed per-OS update bundles with staged or manual install toggle and rollback to prior signed build | Smallest package footprint and one workspace UI; minor OS webview rendering differences require smoke checks on macOS, Windows, and Linux |
| 2. Bundled-browser desktop runtime | Same OS credential-store adapters in the host process | Signed per-OS bundle updates with delta or full-archive delivery | Consistent rendering across platforms, at substantially larger installer and memory overhead |
| 3. Per-OS native shell | Direct native keychain and credential manager APIs | OS-native updaters or store packages | Highest native polish, but duplicates three UI stacks while workspace flows are still evolving |

**Recommendation (`planned`):** choose **Option 1 (system-webview shell wrapping the existing
local web workspace)**. It preserves a single workspace interface across terminal-launched local
web and packaged desktop installs, delegates model keys solely to the operating system
credential store ([ADR-0004](../adr/0004-model-access-routes.md)), and pairs cleanly with
signed, user-controlled update channels per OS. Option 2 remains the fallback only if OS
webview differences block required workspace interactions in testing.

## Pairing-record contract draft (planned)

This contract aligns with the paired-companion route in [context access](context-access.md)
(`B4` and `T2` in [system work](../roadmap/system-work.md)).

### `pairing.request`

Created when the app displays a pairing prompt for a device.

| Field | Type / Rule | Notes |
| --- | --- | --- |
| `requestId` | string identifier | Unique request identifier |
| `codeHash` | opaque hash string | Hash of the one-time six-word pairing code; the raw code is never stored |
| `workspaceId` | string identifier | Initiating workspace or agent definition reference |
| `issuedAt` | ISO timestamp | When the one-time code was generated |
| `expiresAt` | ISO timestamp | Short time-to-live expiry; expired requests cannot complete |
| `status` | enum (`pending`, `paired`, `expired`, `cancelled`) | Transitions once to a terminal state |

### `pairing.record`

Created once a companion completes a valid `pairing.request` over an outbound connection.

| Field | Type / Rule | Notes |
| --- | --- | --- |
| `deviceId` | string identifier | Stable companion device identifier within the workspace |
| `displayName` | non-empty string | Human-readable label shown in the pairing list |
| `pairedAt` | ISO timestamp | When pairing completed |
| `expiresAt` | ISO timestamp or `null` | Session or token expiry if bounded |
| `tokenHandle` | opaque credential reference | Reference into the device or session store; never a raw secret or token |
| `status` | enum (`active`, `revoked`) | Only `active` records authorize companion actions |
| `sharedScopes` | ordered list of scope entries | Explicit folders or application surfaces shared from the device |
| `policyRef` | string identifier | Reference to the shared `autonomy.policy` record |
| `revokedAt` | ISO timestamp or `null` | Set when either side revokes the pairing |
| `revokedBy` | enum (`app`, `device`, `null`) | Records which side initiated revocation |

### Contract invariants

- **Outbound-only:** the companion opens and holds the connection to the app; nothing on the
  device opens an inbound listener, binds a public port, or publishes a reachable device
  address.
- **No raw secrets in records:** neither `pairing.request` nor `pairing.record` carries raw
  pairing codes, session tokens, API keys, or local filesystem credential dumps.
- **Stricter policy wins:** the companion evaluates `autonomy.policy` locally before acting on
  any hand-off step; a server request cannot raise the chosen autonomy level, and any
  mismatch resolves to the stricter rule.
- **Immediate revocation:** revoking from either `app` or `device` marks `status` as
  `revoked`, drops `tokenHandle`, and blocks any further action before the next tool step runs.
- **Attached provenance:** tool outputs returned from a paired device enter context through
  `capillary` with `deviceId` provenance preserved (`T2` and `C2` in
  [system work](../roadmap/system-work.md)).
