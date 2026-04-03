import "dotenv/config";
import {
  ContactRelationship,
  ExclusionAction,
  ExclusionMatchField,
  ExclusionMatchType,
  FeedSyncStatus,
  FeedTopologyType,
  OrganisationType,
  PrismaClient,
} from "@prisma/client";
import { env } from "../src/lib/env";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);

  const user = await prisma.user.upsert({
    where: {
      email: env.SEED_ADMIN_EMAIL,
    },
    update: {
      passwordHash,
      name: "SportsCal Admin",
    },
    create: {
      email: env.SEED_ADMIN_EMAIL,
      name: "SportsCal Admin",
      passwordHash,
    },
  });

  const existingFamily = await prisma.family.findUnique({
    where: {
      inviteCode: "sportscal-seed-family",
    },
    select: {
      id: true,
    },
  });

  if (existingFamily) {
    await prisma.family.delete({
      where: {
        id: existingFamily.id,
      },
    });
  }

  const family = await prisma.family.create({
    data: {
      inviteCode: "sportscal-seed-family",
      name: env.SPORTS_CAL_FAMILY_NAME,
      ownerId: user.id,
    },
  });

  await prisma.familyMember.create({
    data: {
      familyId: family.id,
      userId: user.id,
      role: "admin",
    },
  });

  const sportTypes = await Promise.all(
    ["Cricket", "Football", "Other"].map((name) =>
      prisma.sportType.create({
        data: {
          familyId: family.id,
          name,
          slug: name.toLowerCase(),
        },
      }),
    ),
  );

  const cricket = sportTypes.find((sport) => sport.slug === "cricket");
  const football = sportTypes.find((sport) => sport.slug === "football");
  const other = sportTypes.find((sport) => sport.slug === "other");

  if (!cricket || !football || !other) {
    throw new Error("Expected seed sport types to exist");
  }

  const [lana] = await Promise.all([
    prisma.child.create({
      data: {
        id: "lana-seed-child",
        familyId: family.id,
        name: "Lana",
        baseColour: "teal",
        avatarInitials: "L",
      },
    }),
    prisma.child.create({
      data: {
        id: "alessia-seed-child",
        familyId: family.id,
        name: "Alessia",
        baseColour: "coral",
        avatarInitials: "A",
      },
    }),
  ]);

  const contacts = [
    ["Rachael", ContactRelationship.parent],
    ["Pinal", ContactRelationship.parent],
    ["Grandma", ContactRelationship.grandparent],
    ["Grandad", ContactRelationship.grandparent],
    ["Bapa", ContactRelationship.grandparent],
    ["Ba", ContactRelationship.grandparent],
  ] as const;

  for (const [name, relationship] of contacts) {
    await prisma.familyContact.create({
      data: {
        familyId: family.id,
        name,
        relationship,
      },
    });
  }

  async function createOrganisation(input: {
    name: string;
    contextSport: string;
    type: OrganisationType;
    colour: string;
    sportTypeIds: string[];
  }) {
    const organisation = await prisma.organisation.create({
      data: {
        familyId: family.id,
        name: input.name,
        contextSport: input.contextSport,
        type: input.type,
        colour: input.colour,
      },
    });

    for (const sportTypeId of input.sportTypeIds) {
      await prisma.organisationSport.create({
        data: {
          organisationId: organisation.id,
          sportTypeId,
        },
      });
    }

    return organisation;
  }

  const somersetFaEtc = await createOrganisation({
    name: "Somerset FA ETC",
    contextSport: "Football",
    type: OrganisationType.regional,
    colour: "#f97316",
    sportTypeIds: [football.id],
  });
  const millfieldFootball = await createOrganisation({
    name: "Millfield School",
    contextSport: "Football",
    type: OrganisationType.school,
    colour: "#9333ea",
    sportTypeIds: [football.id],
  });
  const middlesexCcc = await createOrganisation({
    name: "Middlesex CCC",
    contextSport: "Cricket",
    type: OrganisationType.county,
    colour: "#1d4ed8",
    sportTypeIds: [cricket.id],
  });
  const essexCcc = await createOrganisation({
    name: "Essex CCC",
    contextSport: "Cricket",
    type: OrganisationType.county,
    colour: "#4f46e5",
    sportTypeIds: [cricket.id],
  });
  const lordsCricket = await createOrganisation({
    name: "Lord's",
    contextSport: "Cricket",
    type: OrganisationType.academy,
    colour: "#0891b2",
    sportTypeIds: [cricket.id],
  });
  const ealingCc = await createOrganisation({
    name: "Ealing CC",
    contextSport: "Cricket",
    type: OrganisationType.club,
    colour: "#0f766e",
    sportTypeIds: [cricket.id],
  });
  const millfieldCricket = await createOrganisation({
    name: "Millfield School",
    contextSport: "Cricket",
    type: OrganisationType.school,
    colour: "#7c3aed",
    sportTypeIds: [cricket.id, other.id],
  });

  async function createTeam(input: {
    orgId: string;
    childId: string;
    name: string;
    sport: string;
    colour: string;
    ageGroup?: string;
  }) {
    return prisma.team.create({
      data: input,
    });
  }

  const lanaTeams = {
    somersetEtcU16s: await createTeam({
      orgId: somersetFaEtc.id,
      childId: lana.id,
      name: "ETC U16s",
      sport: "Football",
      colour: "#f97316",
      ageGroup: "U16",
    }),
    millfieldFootball1stXI: await createTeam({
      orgId: millfieldFootball.id,
      childId: lana.id,
      name: "GIRLS 1st XI",
      sport: "Football",
      colour: "#9333ea",
      ageGroup: "1st XI",
    }),
    millfieldFootballU16A: await createTeam({
      orgId: millfieldFootball.id,
      childId: lana.id,
      name: "Girls-U16A",
      sport: "Football",
      colour: "#a855f7",
      ageGroup: "U16A",
    }),
    millfieldFootballU15A: await createTeam({
      orgId: millfieldFootball.id,
      childId: lana.id,
      name: "Girls-U15A",
      sport: "Football",
      colour: "#c084fc",
      ageGroup: "U15A",
    }),
    middlesexU15: await createTeam({
      orgId: middlesexCcc.id,
      childId: lana.id,
      name: "U15",
      sport: "Cricket",
      colour: "#1d4ed8",
      ageGroup: "U15",
    }),
    middlesexU16: await createTeam({
      orgId: middlesexCcc.id,
      childId: lana.id,
      name: "U16",
      sport: "Cricket",
      colour: "#2563eb",
      ageGroup: "U16",
    }),
    middlesexU18: await createTeam({
      orgId: middlesexCcc.id,
      childId: lana.id,
      name: "U18",
      sport: "Cricket",
      colour: "#3b82f6",
      ageGroup: "U18",
    }),
    middlesexEpp: await createTeam({
      orgId: middlesexCcc.id,
      childId: lana.id,
      name: "EPP",
      sport: "Cricket",
      colour: "#60a5fa",
      ageGroup: "EPP",
    }),
    essexEpp: await createTeam({
      orgId: essexCcc.id,
      childId: lana.id,
      name: "EPP",
      sport: "Cricket",
      colour: "#6366f1",
      ageGroup: "EPP",
    }),
    lordsU15: await createTeam({
      orgId: lordsCricket.id,
      childId: lana.id,
      name: "U15",
      sport: "Cricket",
      colour: "#0891b2",
      ageGroup: "U15",
    }),
    lordsU17: await createTeam({
      orgId: lordsCricket.id,
      childId: lana.id,
      name: "U17",
      sport: "Cricket",
      colour: "#06b6d4",
      ageGroup: "U17",
    }),
    ealingU15: await createTeam({
      orgId: ealingCc.id,
      childId: lana.id,
      name: "U15",
      sport: "Cricket",
      colour: "#0f766e",
      ageGroup: "U15",
    }),
    ealingU17: await createTeam({
      orgId: ealingCc.id,
      childId: lana.id,
      name: "U17",
      sport: "Cricket",
      colour: "#0d9488",
      ageGroup: "U17",
    }),
    ealingWomens: await createTeam({
      orgId: ealingCc.id,
      childId: lana.id,
      name: "Womens",
      sport: "Cricket",
      colour: "#14b8a6",
      ageGroup: "Women",
    }),
    millfieldCricketU15A: await createTeam({
      orgId: millfieldCricket.id,
      childId: lana.id,
      name: "Girls-U15A",
      sport: "Cricket",
      colour: "#7c3aed",
      ageGroup: "U15A",
    }),
    millfieldCricket1stXI: await createTeam({
      orgId: millfieldCricket.id,
      childId: lana.id,
      name: "Girls 1st XI",
      sport: "Cricket",
      colour: "#8b5cf6",
      ageGroup: "1st XI",
    }),
  };

  const feedDefinitions = [
    {
      key: "millfield-cricket-1st-xi",
      displayName: "Millfield School Cricket — Girls 1st XI",
      providerLabel: "SchoolsSports",
      url: env.SPORTS_CAL_FEED_SCHOOL_1ST_XI_URL,
      topologyType: FeedTopologyType.single_team,
      childId: lana.id,
      orgId: millfieldCricket.id,
      teamId: lanaTeams.millfieldCricket1stXI.id,
    },
    {
      key: "millfield-cricket-u15a",
      displayName: "Millfield School Cricket — Girls-U15A",
      providerLabel: "SchoolsSports",
      url: env.SPORTS_CAL_FEED_SCHOOL_U15A_URL,
      topologyType: FeedTopologyType.single_team,
      childId: lana.id,
      orgId: millfieldCricket.id,
      teamId: lanaTeams.millfieldCricketU15A.id,
    },
    {
      key: "ealing-cc",
      displayName: "Ealing CC",
      providerLabel: "Pitchero",
      url: env.SPORTS_CAL_FEED_EALING_CC_URL,
      topologyType: FeedTopologyType.club_level,
      childId: lana.id,
      orgId: ealingCc.id,
      teamId: null,
    },
    {
      key: "lords",
      displayName: "Lord's",
      providerLabel: "Plai",
      url: env.SPORTS_CAL_FEED_LORDS_YOUTH_URL,
      topologyType: FeedTopologyType.club_level,
      childId: lana.id,
      orgId: lordsCricket.id,
      teamId: null,
    },
    {
      key: "spond-relay",
      displayName: "Spond",
      providerLabel: "iCloud relay (Spond)",
      url: env.SPORTS_CAL_FEED_SPOND_URL,
      topologyType: FeedTopologyType.multi_org,
      childId: lana.id,
      orgId: null,
      teamId: null,
    },
  ] as const;

  for (const definition of feedDefinitions) {
    const feed = await prisma.calendarFeed.create({
      data: {
        id: `${definition.key}-feed`,
        childId: definition.childId,
        orgId: definition.orgId,
        teamId: definition.teamId,
        url: definition.url,
        topologyType: definition.topologyType,
        providerLabel: definition.providerLabel,
        displayName: definition.displayName,
        syncStatus: FeedSyncStatus.idle,
      },
    });

    if (definition.key === "lords") {
      await prisma.feedExclusionRule.create({
        data: {
          id: "lords-u13-exclusion-rule",
          feedId: feed.id,
          matchField: ExclusionMatchField.either,
          matchType: ExclusionMatchType.contains,
          matchValue: "U13",
          action: ExclusionAction.log,
        },
      });
    }
  }

  const spondFeed = await prisma.calendarFeed.findUniqueOrThrow({
    where: {
      id: "spond-relay-feed",
    },
  });

  for (const organisation of [middlesexCcc, somersetFaEtc]) {
    await prisma.feedOrganisationScope.create({
      data: {
        feedId: spondFeed.id,
        orgId: organisation.id,
      },
    });
  }

  await prisma.shareLink.create({
    data: {
      familyId: family.id,
      token: "sportscal-readonly-demo",
    },
  });

  console.log(
    `Seeded family ${family.id} with Lana and Alessia using the reworked Lana organisation model.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
