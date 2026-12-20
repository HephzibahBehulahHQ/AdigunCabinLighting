# Deterministic session-transition fixtures

Hosted validation at d8216ff completed with 63 browser passes and one failure in
the stale-response case. That fixture held every session probe, including healthy
probes after fresh authentication. It now arms exactly one old probe and verifies
cancellation of that exact request. Later probes receive the verified session.
The membership-revocation fixture likewise models an explicit revocation followed
by valid membership after fresh-code verification.

Both existing ownership/recovery assertions remain. Four targeted native cases
(two bounded repetitions) passed locally. No timeout or production guard changed.
Full hosted validation is still required; synthetic transport is not provider proof.
