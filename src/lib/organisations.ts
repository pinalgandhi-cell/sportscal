export function getOrganisationDisplayName(organisation: {
  name: string;
  contextSport: string;
}) {
  return organisation.contextSport
    ? `${organisation.name} · ${organisation.contextSport}`
    : organisation.name;
}
