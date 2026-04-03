import type { EventStatus, EventType } from "@prisma/client";

export type LanaClassificationHint = {
  orgName: string;
  contextSport: string;
  sport: string;
  teamName: string | null;
  type: EventType | null;
  status: EventStatus | null;
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function hasAllTokens(text: string, tokens: string[]) {
  return tokens.every((token) => text.includes(token));
}

function inferSchoolTeam(text: string) {
  if (hasAllTokens(text, ["1st", "xi"]) || hasAllTokens(text, ["first", "xi"])) {
    return "Girls 1st XI";
  }

  if (text.includes("u16a")) {
    return "Girls-U16A";
  }

  if (text.includes("u15a")) {
    return "Girls-U15A";
  }

  return null;
}

function inferAgeGroupTeam(
  text: string,
  options: Array<{ tokens: string[]; teamName: string }>,
) {
  for (const option of options) {
    if (hasAllTokens(text, option.tokens)) {
      return option.teamName;
    }
  }

  return null;
}

export function inferLanaClassification(value: string): LanaClassificationHint | null {
  const text = normalizeText(value);

  if (text.includes("somerset") || text.includes("etc u16s") || text.includes("etc")) {
    return {
      orgName: "Somerset FA ETC",
      contextSport: "Football",
      sport: "Football",
      teamName: "ETC U16s",
      type: text.includes("training") ? "training" : null,
      status: "confirmed",
    };
  }

  if (
    text.includes("middlesex ccc") ||
    text.includes("middlesex county cricket") ||
    text.includes("mccc")
  ) {
    return {
      orgName: "Middlesex CCC",
      contextSport: "Cricket",
      sport: "Cricket",
      teamName: inferAgeGroupTeam(text, [
        { tokens: ["u15"], teamName: "U15" },
        { tokens: ["u16"], teamName: "U16" },
        { tokens: ["u18"], teamName: "U18" },
        { tokens: ["epp"], teamName: "EPP" },
      ]),
      type: null,
      status: "confirmed",
    };
  }

  if (text.includes("essex ccc") || text.includes("essex county cricket")) {
    return {
      orgName: "Essex CCC",
      contextSport: "Cricket",
      sport: "Cricket",
      teamName: text.includes("epp") ? "EPP" : null,
      type: null,
      status: "confirmed",
    };
  }

  if (text.includes("lord s") || text.includes("lords")) {
    return {
      orgName: "Lord's",
      contextSport: "Cricket",
      sport: "Cricket",
      teamName: inferAgeGroupTeam(text, [
        { tokens: ["u15"], teamName: "U15" },
        { tokens: ["u17"], teamName: "U17" },
      ]),
      type: null,
      status: "confirmed",
    };
  }

  if (text.includes("ealing cc") || text.includes("ealing cricket")) {
    return {
      orgName: "Ealing CC",
      contextSport: "Cricket",
      sport: "Cricket",
      teamName: inferAgeGroupTeam(text, [
        { tokens: ["u15"], teamName: "U15" },
        { tokens: ["u17"], teamName: "U17" },
        { tokens: ["women"], teamName: "Womens" },
        { tokens: ["womens"], teamName: "Womens" },
      ]),
      type: null,
      status: "confirmed",
    };
  }

  if (text.includes("millfield") && text.includes("football")) {
    return {
      orgName: "Millfield School",
      contextSport: "Football",
      sport: "Football",
      teamName: inferSchoolTeam(text),
      type: null,
      status: "confirmed",
    };
  }

  if (text.includes("millfield") && text.includes("cricket")) {
    return {
      orgName: "Millfield School",
      contextSport: "Cricket",
      sport: "Cricket",
      teamName: inferSchoolTeam(text),
      type: null,
      status: "confirmed",
    };
  }

  return null;
}
