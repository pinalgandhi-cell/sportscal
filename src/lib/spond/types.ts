export type SpondLoginResponse = {
  loginToken?: string;
};

export type SpondLocation = {
  address?: string | null;
  feature?: string | null;
  featureName?: string | null;
  name?: string | null;
};

export type SpondEvent = {
  id?: string;
  heading?: string | null;
  description?: string | null;
  startTimestamp?: string | null;
  endTimestamp?: string | null;
  cancelled?: boolean | null;
  location?: SpondLocation | null;
  groupId?: string | null;
  subGroupId?: string | null;
  subgroupId?: string | null;
  recipients?: {
    group?: {
      name?: string | null;
    } | null;
  } | null;
} & Record<string, unknown>;

export type SpondGroup = {
  id: string;
  name: string;
};

export type SpondEventQuery = {
  groupId?: string;
  subgroupId?: string;
  includeScheduled?: boolean;
  includeHidden?: boolean;
  maxEnd?: Date;
  maxStart?: Date;
  minEnd?: Date;
  minStart?: Date;
  maxEvents?: number;
};
