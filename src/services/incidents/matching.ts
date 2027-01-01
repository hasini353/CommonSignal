import type { Incident, IncidentMatch, Location, Report } from "@/domain/types";

/**
 * Transparent matching explanation helper for the frontend demo layer.
 * Never merges reports automatically; always exposes factor scores so an
 * operator can confirm, flag for review, or reject a candidate association.
 */
export function buildCandidateMatch(
  report: Report,
  incident: Incident,
  locations: Location[],
  evaluatedAt: string
): IncidentMatch {
  const locationSame = report.extracted.buildingId === incident.primaryLocationId;
  const locationInAffected = incident.affectedLocationIds.includes(report.extracted.buildingId);
  const locationScore = locationSame ? 0.96 : locationInAffected ? 0.78 : 0.22;

  const categoryScore = report.extracted.category === incident.category ? 0.98 : 0.18;

  const reportTime = new Date(report.receivedAt).getTime();
  const incidentStart = new Date(incident.firstReportedAt).getTime();
  const incidentLast = new Date(incident.lastUpdatedAt).getTime();
  const minutesFromRange =
    reportTime >= incidentStart && reportTime <= incidentLast + 3600_000
      ? 0
      : Math.min(
          Math.abs(reportTime - incidentStart),
          Math.abs(reportTime - incidentLast)
        ) / 60_000;

  const timeScore =
    minutesFromRange === 0
      ? 0.92
      : minutesFromRange <= 45
        ? 0.84
        : minutesFromRange <= 120
          ? 0.65
          : 0.34;

  const incidentText = `${incident.title} ${incident.description}`.toLowerCase();
  const matchedKeywords = report.extracted.keywords.filter((kw) =>
    incidentText.includes(kw.toLowerCase())
  );
  const symptomScore =
    report.extracted.keywords.length === 0
      ? 0.4
      : Math.min(0.95, 0.35 + (matchedKeywords.length / report.extracted.keywords.length) * 0.6);

  const confidence = Number(
    (locationScore * 0.34 + categoryScore * 0.28 + timeScore * 0.18 + symptomScore * 0.2).toFixed(2)
  );

  const reportBuilding = locations.find((l) => l.id === report.extracted.buildingId)?.name ?? report.extracted.locationText;
  const incidentBuilding = locations.find((l) => l.id === incident.primaryLocationId)?.name ?? incident.primaryLocationId;

  return {
    id: `MAT-${report.id.replace("RPT-", "")}-${incident.id}`,
    reportId: report.id,
    incidentId: incident.id,
    confidence,
    decision: confidence >= 0.78 ? "suggested" : "needs_review",
    rationale:
      confidence >= 0.78
        ? `Strong alignment across location, category, and symptom wording with ${incident.id}. Recommend operator confirmation.`
        : `Partial overlap detected with ${incident.id}. Human review required before associating this report.`,
    evaluatedAt,
    factors: [
      {
        key: "location",
        label: "Location similarity",
        score: Number(locationScore.toFixed(2)),
        explanation: locationSame
          ? `Exact building match (${reportBuilding}).`
          : `Report references ${reportBuilding}; incident is anchored at ${incidentBuilding}.`,
      },
      {
        key: "category",
        label: "Category similarity",
        score: Number(categoryScore.toFixed(2)),
        explanation:
          report.extracted.category === incident.category
            ? `Both records classified under ${incident.category}.`
            : `Report classified as ${report.extracted.category} vs incident ${incident.category}.`,
      },
      {
        key: "time_overlap",
        label: "Time overlap",
        score: Number(timeScore.toFixed(2)),
        explanation:
          minutesFromRange === 0
            ? "Received inside the active reporting window of the incident."
            : `Received ~${Math.round(minutesFromRange)} minutes outside the core window.`,
      },
      {
        key: "symptom",
        label: "Symptom similarity",
        score: Number(symptomScore.toFixed(2)),
        explanation:
          matchedKeywords.length > 0
            ? `Shared signal terms: ${matchedKeywords.join(", ")}.`
            : "Limited lexical overlap with current incident description.",
      },
    ],
  };
}
