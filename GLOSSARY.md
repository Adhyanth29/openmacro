# OpenMacro

An on-device nutrition tracker: log food quickly, track body weight, and get calorie and macro targets that adapt to what your body actually does.

## Body weight

**Weigh-in**:
One scale reading on one date. At most one per date counts.
_Avoid_: Measurement, entry

**Trend weight**:
A smoothed estimate of true body weight that ignores day-to-day water swings. Shown to the user; never fed into expenditure.
_Avoid_: Average weight, moving average

## Energy

**Expenditure**:
The estimated calories a person burns per day (TDEE), inferred from intake and the change in body weight.
_Avoid_: TDEE (in UI), maintenance, metabolism, burn

**Prior**:
The expenditure guessed from body stats and activity level before any logs exist. Its influence fades as data accumulates.
_Avoid_: Initial estimate, BMR

**Complete day**:
A date the user has fully logged. Only complete days count as intake evidence.
_Avoid_: Logged day, finished day

## Coaching

**Goal rate**:
The intended change in body weight per week, as a signed fraction of body weight.
_Avoid_: Pace, speed

**Target**:
The daily calories, protein, fat and carbs the user aims for during one week.
_Avoid_: Budget, goal, plan

**Check-in**:
The weekly moment a new target is computed from the current expenditure and goal rate.
_Avoid_: Update, adjustment

## Food

**Food**:
A named item with nutrients per 100 g, either from a provider or created by the user.
_Avoid_: Product, item, ingredient

**Serving**:
A named amount of a food with its weight in grams (e.g. "1 slice = 28 g").
_Avoid_: Portion, unit

**Provider**:
An external food database that can be searched or queried by barcode.
_Avoid_: API, source, store

**Log entry**:
An amount of a food eaten on a date in a meal.
_Avoid_: Food entry, record

**Nutrient snapshot**:
The nutrients of a log entry frozen at the time of logging, so later edits to the food don't rewrite history.
_Avoid_: Cached nutrients

**Label scan**:
Reading the nutrition table on a package with the phone camera to fill in a food's values, which the user checks before saving.
_Avoid_: OCR, photo logging
