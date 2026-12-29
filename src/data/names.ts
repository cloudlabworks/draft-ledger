/**
 * Champion names bundled with this build, if any. The list lives under riot/ so a
 * build, or a copy of the repository, without that directory carries no Riot content.
 */
const modules = import.meta.glob<{ CHAMPIONS: readonly string[] }>('../../riot/champions.ts');

export async function bundledNames(): Promise<readonly string[]> {
  if (!__RIOT_NAMES__) return [];
  const load = Object.values(modules)[0];
  return load ? (await load()).CHAMPIONS : [];
}
