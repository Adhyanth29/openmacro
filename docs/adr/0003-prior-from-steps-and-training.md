# The prior comes from steps and training hours, not a single activity level

The classic 5-level activity multiplier (1.2–1.9) is vague, jumps about 300 kcal per level, and users pick a level too high. Starting targets decide whether people keep using the app, so we ask for daily steps (excluding workouts) and weekly hours of weight training and cardio instead:

prior = min(1.9 × BMR, 1.3 × BMR + max(0, steps − 3000)/1000 × 0.375 × kg + 0.75 × kg × (2.5 × lift h + 5 × cardio h) / 7)

- Net walking is ~0.5 kcal/kg/km. Training uses net METs (Compendium values minus the resting 1 MET): resistance training ~3.5, typical cardio ~6.
- Self-reported exercise is credited at 75%, because of over-reporting and compensation.
- 1.3 is a judgment call between measured free-living levels and erring low for people trying to lose weight.

These are starting values only: logged intake and the weight trend take over within 2–4 weeks (ADR 0002).
