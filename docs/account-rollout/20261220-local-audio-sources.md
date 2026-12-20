# Local audio source provenance

Playback URLs now live in a Studio-local registry rather than editable cue metadata.
Only registering a Blob creates a source. Cue copies and metadata-provided URLs do
not grant playback access. Removal, replacement and Studio retirement revoke the
registered sources. Existing owner-scoped IndexedDB storage and all UI are retained.

Validation: two new registry ownership/revocation tests passed; all 108 unit tests,
lint and production build passed. The existing native announcement import, reload
and playback-control browser case passed (29.5 seconds). That case explicitly stubs
media playback and does not certify decoding or sound output.

This defensively addresses source provenance at the two audio assignments reported
by CodeQL. The detailed alert flow was not accessible through the connected code-
scanning API. No finding is suppressed or marked resolved; hosted scanner results
are still required. This change does not alter release approval, account services,
private capability flags, production gates or the approved account design.
