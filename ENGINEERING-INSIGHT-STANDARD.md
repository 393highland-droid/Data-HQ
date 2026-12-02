# DATA HQ engineering insight standard — Rev 48

Calculate → Understand → Visualize → Diagnose → Optimize.

Every new applicable engineering tool should expose equation terms, linked inputs, units, assumptions, dependency mapping, deterministic diagnostics, and independently perturbed sensitivity or scenario results. Existing solver results remain authoritative; no AI or external calls are required. Unsupported checks must be identified, not represented as passed. No diagnostic is an engineering approval.

Rev 48 implements shared adapter registry and Math Lab adapters for calculus, quadratic, matrix, vibration and beam load cases. Other modules are not yet integrated: Gear Design, Mechanics, Hydraulics/Excel, MATLAB, Python, P&ID and code applicability require dedicated adapters. Existing animated Equation Explorer remains separate and is linked from Math Lab. What-if previews are not automatic optimization; graphical animation is provided by existing workspace where available. Sensitivities use +10% one-at-a-time perturbations; internal units are stated; zero or invalid baseline results have no percentage.

Acceptance checks for each adapter: documented formula, units, known-answer test, invalid inputs, stale-state handling, imperial conversion, keyboard/touch accessibility, no changes to the solver inputs during preview, and clear scope limits. Verify in browser before relying on the feature.

## Rev 49 — Hydraulic workspace
All eight hydraulic workbook definitions now live in a shared registry exposed by excel-export.js. The in-app interpreter evaluates their fixed formulas and constraints, preserving transition-regime exclusions and safety scope. Current-input export uses the same native workbook formulas. Hydraulic adapters register with the Engineering Insight Engine for sensitivity; symbol dependency mapping is computed from the shared cell references. SI inputs remain the workbook convention. This is not a linked circuit or validated design solver.
