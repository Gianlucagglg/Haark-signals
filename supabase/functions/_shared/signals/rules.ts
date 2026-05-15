// Rule engine — provider-agnostic.
// Each rule takes a `NormalizedCrmContext` and returns 0..1 envelopes.
// Rules are intentionally conservative: when data is missing (e.g. the
// portal didn't grant the engagement scope), the rule does not fire
// rather than reporting a false positive.

import type { NormalizedCrmContext } from "../providers/types.ts";
import type { SignalEnvelope } from "./types.ts";

const DAY = 24 * 60 * 60 * 1000;

const THRESHOLDS = {
  noRecentActivityDays: 30,
  stalledDealDays: 21,
  renewalWindowDays: 60,
  staleOpenDealDays: 45,
};

type Rule = (ctx: NormalizedCrmContext, now: Date) => SignalEnvelope | null;

// ---------------------------------------------------------------------
// no_recent_activity
// ---------------------------------------------------------------------
const noRecentActivity: Rule = (ctx, now) => {
  if (ctx.activities.length === 0) {
    // If we can verify the object has been around for at least the
    // threshold and we have *no* activity, fire. Otherwise skip.
    if (!ctx.createdAt) return null;
    if (now.getTime() - ctx.createdAt.getTime() < THRESHOLDS.noRecentActivityDays * DAY) {
      return null;
    }
    return {
      type: "no_recent_activity",
      priority: "medium",
      title: "Aucune activité récente",
      description: `Aucune activité enregistrée sur ce ${labelObject(ctx)} depuis sa création.`,
      recommendedAction: "Reprenez contact ou loggez la dernière interaction connue.",
      evidence: { lastActivityAt: null, thresholdDays: THRESHOLDS.noRecentActivityDays },
      sourceProvider: ctx.provider,
      sourceObjectType: ctx.objectType,
      sourceObjectId: ctx.objectId,
      detectedAt: now,
    };
  }
  const last = ctx.activities[0].occurredAt;
  const days = Math.floor((now.getTime() - last.getTime()) / DAY);
  if (days < THRESHOLDS.noRecentActivityDays) return null;
  return {
    type: "no_recent_activity",
    priority: days > 60 ? "high" : "medium",
    title: `Aucune activité depuis ${days} jours`,
    description: `Dernière activité il y a ${days} jours sur ce ${labelObject(ctx)}.`,
    recommendedAction: "Programmez une relance dans les prochains jours.",
    evidence: { lastActivityAt: last.toISOString(), daysSince: days },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// no_next_step
// ---------------------------------------------------------------------
const noNextStep: Rule = (ctx, now) => {
  const openFutureTasks = ctx.tasks.filter(
    (t) => !t.isCompleted && t.dueAt && t.dueAt.getTime() >= now.getTime(),
  );
  if (openFutureTasks.length > 0) return null;
  return {
    type: "no_next_step",
    priority: "medium",
    title: "Aucune prochaine action planifiée",
    description: `Aucune tâche future n'est associée à ce ${labelObject(ctx)}.`,
    recommendedAction: "Créez une tâche claire (appel, email, démo) pour faire avancer le dossier.",
    evidence: { openFutureTasks: 0 },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// stalled_deal
// ---------------------------------------------------------------------
const stalledDeal: Rule = (ctx, now) => {
  if (ctx.objectType !== "deal") return null;
  if (!ctx.stage?.enteredAt) return null;
  if (ctx.isOpen === false) return null;
  const days = Math.floor((now.getTime() - ctx.stage.enteredAt.getTime()) / DAY);
  if (days < THRESHOLDS.stalledDealDays) return null;
  return {
    type: "stalled_deal",
    priority: days > 45 ? "high" : "medium",
    title: `Deal bloqué depuis ${days} jours`,
    description: `Ce deal est dans la même étape (${ctx.stage.label ?? "?"}) depuis ${days} jours.`,
    recommendedAction: "Identifiez le blocage côté prospect et proposez une étape concrète.",
    evidence: {
      stage: ctx.stage.label,
      enteredStageAt: ctx.stage.enteredAt.toISOString(),
      daysInStage: days,
    },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// renewal_without_activity
// ---------------------------------------------------------------------
const renewalWithoutActivity: Rule = (ctx, now) => {
  if (!ctx.renewalDate) return null;
  const daysToRenewal = Math.floor(
    (ctx.renewalDate.getTime() - now.getTime()) / DAY,
  );
  if (daysToRenewal < 0 || daysToRenewal > THRESHOLDS.renewalWindowDays) return null;
  const last = ctx.activities[0]?.occurredAt ?? null;
  const daysSinceActivity = last
    ? Math.floor((now.getTime() - last.getTime()) / DAY)
    : Infinity;
  if (daysSinceActivity < 14) return null;
  return {
    type: "renewal_without_activity",
    priority: "high",
    title: "Renouvellement proche sans activité",
    description: `Renouvellement dans ${daysToRenewal} jours, mais aucune activité depuis ${
      Number.isFinite(daysSinceActivity) ? `${daysSinceActivity} jours` : "longtemps"
    }.`,
    recommendedAction: "Planifiez un point de renouvellement cette semaine.",
    evidence: {
      renewalAt: ctx.renewalDate.toISOString(),
      daysToRenewal,
      lastActivityAt: last?.toISOString() ?? null,
    },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// single_threaded_relationship
// ---------------------------------------------------------------------
const singleThreadedRelationship: Rule = (ctx, now) => {
  // Only meaningful when we actually fetched contacts.
  if (ctx.contacts.length === 0) return null;
  if (ctx.contacts.length > 1) return null;
  return {
    type: "single_threaded_relationship",
    priority: "medium",
    title: "Relation mono-contact",
    description: "Un seul contact actif est associé à ce dossier.",
    recommendedAction: "Identifiez un second interlocuteur (décideur, sponsor, utilisateur final).",
    evidence: { contactCount: ctx.contacts.length, primaryContact: ctx.contacts[0]?.name ?? null },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// missing_owner
// ---------------------------------------------------------------------
const missingOwner: Rule = (ctx, now) => {
  if (ctx.owner) return null;
  return {
    type: "missing_owner",
    priority: "high",
    title: "Aucun owner défini",
    description: `Ce ${labelObject(ctx)} n'a pas d'owner clair dans le CRM.`,
    recommendedAction: "Attribuez un owner pour clarifier la responsabilité commerciale.",
    evidence: { owner: null },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

// ---------------------------------------------------------------------
// stale_open_deal
// ---------------------------------------------------------------------
const staleOpenDeal: Rule = (ctx, now) => {
  if (ctx.objectType !== "deal") return null;
  if (ctx.isOpen === false) return null;
  const ref = ctx.updatedAt ?? ctx.createdAt;
  if (!ref) return null;
  const last = ctx.activities[0]?.occurredAt ?? ref;
  const days = Math.floor((now.getTime() - last.getTime()) / DAY);
  if (days < THRESHOLDS.staleOpenDealDays) return null;
  return {
    type: "stale_open_deal",
    priority: "high",
    title: `Deal ouvert et inactif (${days} jours)`,
    description: `Ce deal est toujours ouvert mais sans activité depuis ${days} jours.`,
    recommendedAction: "Décidez s'il faut relancer, requalifier ou clôturer le deal.",
    evidence: { daysSinceLastActivity: days, isOpen: ctx.isOpen },
    sourceProvider: ctx.provider,
    sourceObjectType: ctx.objectType,
    sourceObjectId: ctx.objectId,
    detectedAt: now,
  };
};

const ALL_RULES: Rule[] = [
  noRecentActivity,
  noNextStep,
  stalledDeal,
  renewalWithoutActivity,
  singleThreadedRelationship,
  missingOwner,
  staleOpenDeal,
];

export function runRules(
  ctx: NormalizedCrmContext,
  now: Date = new Date(),
): SignalEnvelope[] {
  const out: SignalEnvelope[] = [];
  for (const rule of ALL_RULES) {
    try {
      const s = rule(ctx, now);
      if (s) out.push(s);
    } catch (err) {
      console.error("[haark-signals] rule failed", err);
    }
  }
  // Sort by priority then type for stable display order.
  const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
  out.sort((a, b) => order[a.priority] - order[b.priority]);
  return out;
}

function labelObject(ctx: NormalizedCrmContext): string {
  return ctx.objectType === "deal" ? "deal" : "compte";
}
