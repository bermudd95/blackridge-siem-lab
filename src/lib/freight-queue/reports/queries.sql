-- Freight case queue lab — illustrative SQL over a normalized form of the seed.
-- Synthetic only. Table shapes mirror src/lib/freight-queue seed objects.

-- Cases flagged per day
SELECT date(flagged_at) AS day, COUNT(*) AS cases_flagged
FROM model_flagged_cases
GROUP BY date(flagged_at)
ORDER BY day;

-- Open backlog (no disposition row)
SELECT c.id, c.workstream, c.model_score, c.flagged_at, c.sla_hours
FROM model_flagged_cases c
LEFT JOIN case_dispositions d ON d.case_id = c.id
WHERE d.case_id IS NULL
ORDER BY c.flagged_at;

-- SLA adherence among disposed cases
SELECT
  COUNT(*) AS disposed,
  SUM(CASE WHEN (julianday(d.disposition_at) - julianday(c.flagged_at)) * 24 <= c.sla_hours THEN 1 ELSE 0 END) AS within_sla,
  ROUND(
    100.0 * SUM(CASE WHEN (julianday(d.disposition_at) - julianday(c.flagged_at)) * 24 <= c.sla_hours THEN 1 ELSE 0 END)
    / COUNT(*),
    1
  ) AS sla_adherence_pct
FROM model_flagged_cases c
JOIN case_dispositions d ON d.case_id = c.id;

-- Precision by workstream (lab definition: seed true positives / flagged)
SELECT
  workstream,
  COUNT(*) AS flagged,
  SUM(CASE WHEN is_true_positive THEN 1 ELSE 0 END) AS true_positives,
  ROUND(
    100.0 * SUM(CASE WHEN is_true_positive THEN 1 ELSE 0 END) / COUNT(*),
    1
  ) AS precision_pct
FROM model_flagged_cases
GROUP BY workstream
ORDER BY precision_pct DESC;

-- Top false-positive reason codes on close
SELECT false_positive_reason AS reason, COUNT(*) AS n
FROM case_dispositions
WHERE disposition = 'close' AND false_positive_reason IS NOT NULL
GROUP BY false_positive_reason
ORDER BY n DESC, reason;
