# Account dialog dismissal and keyboard access

Close remains available when guest access expires or identity cannot be verified.
Escape dismisses the form; Tab/Shift+Tab stay within its visible controls. Closing
returns focus to the native Account trigger, or to an accessible reopen control
while access is locked. The native Studio remains inert in that locked state; no
edit authority or session is granted by dismissal.

Dismissal belongs only to its current workspace/access state. Closing a panel in
an active guest session cannot suppress the later expiry prompt. The normal
approved centred navy/gold dialog and all four existing translations remain.

Local validation: lint, production build and 110 unit tests passed. All five
account browser cases passed, covering mobile entry, separate registration/sign-in,
prompt refresh/BFCache recovery, keyboard focus/dismissal and later guest expiry.
Account transport is explicitly synthetic. Hosted/native/scanner checks and real
provider two-account verification remain required; no release or private-feature
activation is certified. Backend, release records and publisher guards are unchanged.
