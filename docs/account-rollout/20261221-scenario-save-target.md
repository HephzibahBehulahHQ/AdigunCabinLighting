# Saving an imported cabin scenario

Importing a valid scenario creates a separate browser project. Its first account save must create its own record. Further saves of the same account project use that record and revision. A failed import leaves the existing target intact.

The Chromium regression uses the real Studio with synthetic account transport. It saves twice, imports an A330 scenario, then checks that the new project sends neither the previous record ID nor its revision. Before the fix the third request sent the previous ID, which the database rejects for a different native project. The existing database identity check and private workspace settings remain unchanged.
