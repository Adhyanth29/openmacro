# Expenditure is a stateless regression, not a running average

Expenditure is recomputed from scratch from the last 42 days of logs: an ordinary-least-squares slope of raw weigh-ins, converted to calories (7700 kcal/kg) and subtracted from mean intake on complete days, then blended with the prior by inverse variance. We rejected the obvious "EMA of trend-weight differences" design because EMA lag and single noisy endpoints bias it by 200+ kcal in the first weeks, and running state breaks when the user edits past days. The trend weight is for display only.
